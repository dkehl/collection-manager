"use client";

import {
  Html5QrcodeScanner,
  Html5QrcodeSupportedFormats,
  Html5QrcodeScanType,
} from "html5-qrcode";
import {
  useEffect,
  useRef,
  useState,
} from "react";
import { UPCItemLookup } from "./upc-item-lookup";

const UPCItemAddForm = () => {
  const [lookups, setLookups] = useState<string[]>([]);
  const lookedUpBarcodes = useRef(new Set<string>());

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
        const barcode = decodedBarcode.trim();

        if (!barcode || lookedUpBarcodes.current.has(barcode)) {
          return;
        }

        lookedUpBarcodes.current.add(barcode);
        setLookups((currentLookups) => [...currentLookups, barcode]);
      },
      () => undefined,
    );

    return () => {
      void scanner.clear();
    };
  }, []);

  const removeLookup = (barcode: string) => {
    lookedUpBarcodes.current.delete(barcode);
    setLookups((currentLookups) => (
      currentLookups.filter((currentBarcode) => currentBarcode !== barcode)
    ));
  };

  return (
    <div className="mt-6 space-y-6">
      <section className="space-y-3">
        <h2 className="text-lg font-medium">Capture barcode</h2>
        <div
          id="barcode-reader"
          className="min-h-48 max-w-xl rounded border border-zinc-300"
        />
      </section>

      <section className="space-y-4" aria-live="polite">
        {lookups.map((barcode) => (
          <UPCItemLookup
            key={barcode}
            barcode={barcode}
            onDelete={() => removeLookup(barcode)}
          />
        ))}
      </section>
    </div>
  );
};

export { UPCItemAddForm };
