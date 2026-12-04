"use client";

import {
  Html5QrcodeScanner,
  Html5QrcodeSupportedFormats,
  Html5QrcodeScanType,
} from "html5-qrcode";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  UPCItemLookup,
  type UPCItemLookupCapabilities,
  type UPCItemLookupHandle,
} from "./upc-item-lookup";

const UPCItemAddForm = () => {
  const [lookups, setLookups] = useState<string[]>([]);
  const [lookupCapabilities, setLookupCapabilities] = useState<
    Record<string, UPCItemLookupCapabilities>
  >({});
  const [manualBarcode, setManualBarcode] = useState("");
  const [manualBarcodeError, setManualBarcodeError] = useState("");
  const lookedUpBarcodes = useRef(new Set<string>());
  const lookupHandles = useRef(new Map<string, UPCItemLookupHandle>());
  const lookupContainer = useRef<HTMLDivElement | null>(null);
  const pendingScroll = useRef(false);

  const initiateLookup = useCallback((value: string) => {
    const barcode = value.trim();

    if (!barcode || lookedUpBarcodes.current.has(barcode)) {
      return false;
    }

    lookedUpBarcodes.current.add(barcode);
    pendingScroll.current = true;
    setLookups((currentLookups) => [...currentLookups, barcode]);

    return true;
  }, []);

  useEffect(() => {
    if (!pendingScroll.current) {
      return;
    }

    pendingScroll.current = false;
    const container = lookupContainer.current;

    if (!container) {
      return;
    }

    container.scrollTo({
      top: container.scrollHeight,
      behavior: "smooth",
    });
  }, [lookups]);

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "barcode-reader",
      {
        fps: 10,
        qrbox: {
          width: 320,
          height: 180,
        },
        formatsToSupport: [
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.EAN_13,
        ],
        supportedScanTypes: [
          Html5QrcodeScanType.SCAN_TYPE_CAMERA,
          Html5QrcodeScanType.SCAN_TYPE_FILE,
        ],
      },
      false,
    );

    scanner.render(
      (decodedBarcode) => {
        initiateLookup(decodedBarcode);
      },
      () => undefined,
    );

    return () => {
      void scanner.clear();
    };
  }, [initiateLookup]);

  const handleManualLookup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const barcode = manualBarcode.trim();

    if (!/^\d{12}$|^\d{13}$/.test(barcode)) {
      setManualBarcodeError(
        "Enter a valid 12-digit UPC-A or 13-digit EAN-13 barcode.",
      );
      return;
    }

    if (!initiateLookup(barcode)) {
      setManualBarcodeError(
        "This barcode is already being looked up or has already been looked up.",
      );
      return;
    }

    setManualBarcode("");
    setManualBarcodeError("");
  };

  const removeLookup = (barcode: string) => {
    lookedUpBarcodes.current.delete(barcode);
    setLookups((currentLookups) => (
      currentLookups.filter((currentBarcode) => currentBarcode !== barcode)
    ));
    setLookupCapabilities((currentCapabilities) => {
      const nextCapabilities = { ...currentCapabilities };
      delete nextCapabilities[barcode];

      return nextCapabilities;
    });
  };

  const reportLookupCapabilities = useCallback((
    barcode: string,
    capabilities: UPCItemLookupCapabilities,
  ) => {
    setLookupCapabilities((currentCapabilities) => ({
      ...currentCapabilities,
      [barcode]: capabilities,
    }));
  }, []);

  const addAllLookups = () => {
    Object.entries(lookupCapabilities).forEach(([barcode, capabilities]) => {
      if (capabilities.canAdd) {
        lookupHandles.current.get(barcode)?.addToDatabase();
      }
    });
  };

  const deleteAllLookups = () => {
    Object.entries(lookupCapabilities).forEach(([barcode, capabilities]) => {
      if (capabilities.canDelete) {
        lookupHandles.current.get(barcode)?.deleteFromDatabase();
      }
    });
  };

  const removeAllLookups = () => {
    Object.entries(lookupCapabilities).forEach(([barcode, capabilities]) => {
      if (capabilities.canRemove) {
        removeLookup(barcode);
      }
    });
  };

  const canAddAll = Object.values(lookupCapabilities).some(
    (capabilities) => capabilities.canAdd,
  );
  const canDeleteAll = Object.values(lookupCapabilities).some(
    (capabilities) => capabilities.canDelete,
  );
  const canRemoveAll = Object.values(lookupCapabilities).some(
    (capabilities) => capabilities.canRemove,
  );

  return (
    <div className="upc-item-add-layout mt-6">
      <section
        aria-labelledby="scanner-section-heading"
        className="upc-item-add-scanner min-w-0 space-y-3"
      >
        <h2
          id="scanner-section-heading"
          className="text-lg font-medium"
        >
          Capture barcode
        </h2>
        <div
          id="barcode-reader"
          className="min-h-48 max-w-xl rounded border border-zinc-300"
        />
        <form
          onSubmit={handleManualLookup}
          className="max-w-xl space-y-2"
        >
          <label htmlFor="manual-barcode" className="block font-medium">
            Enter barcode manually
          </label>
          <p className="text-sm text-zinc-600">
            Enter a 12-digit UPC-A or 13-digit EAN-13 barcode.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              id="manual-barcode"
              type="text"
              inputMode="numeric"
              maxLength={13}
              value={manualBarcode}
              aria-invalid={Boolean(manualBarcodeError)}
              aria-describedby={manualBarcodeError
                ? "manual-barcode-error"
                : undefined}
              onChange={(event) => {
                setManualBarcode(event.target.value);
                setManualBarcodeError("");
              }}
              className="min-w-0 flex-1 rounded border px-3 py-2"
            />
            <button
              type="submit"
              className="rounded bg-blue-700 px-4 py-2 text-white"
            >
              Look up manually
            </button>
          </div>
          {manualBarcodeError && (
            <p
              id="manual-barcode-error"
              role="alert"
              className="text-sm text-red-700"
            >
              {manualBarcodeError}
            </p>
          )}
        </form>
      </section>

      <section
        aria-labelledby="lookup-section-heading"
        className="upc-item-add-lookups min-w-0 w-full space-y-3"
      >
        <h2
          id="lookup-section-heading"
          className="text-lg font-medium"
        >
          Lookups
        </h2>
        <div
          ref={lookupContainer}
          aria-label="Barcode lookup cards"
          className="max-h-[60vh] min-h-40 w-full space-y-4 overflow-y-auto overscroll-contain rounded border border-zinc-200 p-3"
        >
          {lookups.length > 0 ? lookups.map((barcode) => (
            <div key={barcode} className="w-full">
              <UPCItemLookup
                ref={(handle) => {
                  if (handle) {
                    lookupHandles.current.set(barcode, handle);
                  } else {
                    lookupHandles.current.delete(barcode);
                  }
                }}
                barcode={barcode}
                onCapabilitiesChange={reportLookupCapabilities}
                onDelete={() => removeLookup(barcode)}
                onRemove={() => removeLookup(barcode)}
              />
            </div>
          )) : (
            <p className="text-sm text-zinc-600">
              Scanned or entered barcodes will appear here.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!canAddAll}
            onClick={addAllLookups}
            className="rounded bg-green-700 px-4 py-2 text-white disabled:opacity-50"
          >
            Add all
          </button>
          <button
            type="button"
            disabled={!canDeleteAll}
            onClick={deleteAllLookups}
            className="rounded bg-red-700 px-4 py-2 text-white disabled:opacity-50"
          >
            Delete all
          </button>
          <button
            type="button"
            disabled={!canRemoveAll}
            onClick={removeAllLookups}
            className="rounded border border-zinc-400 px-4 py-2 disabled:opacity-50"
          >
            Remove all
          </button>
        </div>
      </section>
    </div>
  );
};

export { UPCItemAddForm };
