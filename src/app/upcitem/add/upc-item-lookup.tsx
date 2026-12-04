"use client";

import {
  useEffect,
  useState,
} from "react";
import { ImageUrlField } from "@/lib/ui/image-url-field";
import { ImageUrlPreview } from "@/lib/ui/image-url-preview";

type UPCItemRecord = {
  barcode: string;
  title: string;
  description: string;
  brand: string;
  category: string;
  model: string;
  imageUrl: string;
};

type StoredUPCItem = UPCItemRecord & {
  id: number;
};

type LookupStatus = "pending" | "success" | "failure" | "in_database";

type UPCItemLookupProps = {
  barcode: string;
  onDelete: () => void;
};

const createEmptyRecord = (barcode: string): UPCItemRecord => ({
  barcode,
  title: "",
  description: "",
  brand: "",
  category: "",
  model: "",
  imageUrl: "",
});

const UPCItemLookup = ({
  barcode,
  onDelete,
}: UPCItemLookupProps) => {
  const [record, setRecord] = useState(() => createEmptyRecord(barcode));
  const [lookupStatus, setLookupStatus] = useState<LookupStatus>("pending");
  const [databaseCheckComplete, setDatabaseCheckComplete] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [actionError, setActionError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [savedItemId, setSavedItemId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const lookupBarcode = async () => {
      try {
        const databaseResponse = await fetch(
          `/upcitem/api?barcode=${encodeURIComponent(barcode)}`,
          { signal: controller.signal },
        );
        const databasePayload = await databaseResponse.json() as {
          item?: StoredUPCItem | null;
          message?: string;
          detail?: string;
        };

        if (!databaseResponse.ok) {
          const message = databasePayload.message
            ?? "The database lookup failed.";
          throw new Error(
            databasePayload.detail
              ? `${message} Detail: ${databasePayload.detail}`
              : message,
          );
        }

        if (!("item" in databasePayload)) {
          throw new Error("The database lookup response did not include an item.");
        }

        if (databasePayload.item) {
          const { id, ...storedRecord } = databasePayload.item;
          setRecord(storedRecord);
          setSavedItemId(id);
          setLookupStatus("in_database");
          return;
        }

        setDatabaseCheckComplete(true);

        const response = await fetch("/upcitem/lookup/api", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({ barcode }),
          signal: controller.signal,
        });
        const payload = await response.json() as {
          record?: UPCItemRecord;
          message?: string;
        };

        if (!response.ok) {
          setLookupError(payload.message ?? "UPCItemDB lookup failed.");
          setLookupStatus("failure");
          return;
        }

        if (!payload.record) {
          setLookupError("The lookup response did not include an item.");
          setLookupStatus("failure");
          return;
        }

        setRecord(payload.record);
        setLookupStatus("success");
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        setLookupError(
          error instanceof Error
            ? error.message
            : "UPC item lookup could not be completed.",
        );
        setLookupStatus("failure");
      }
    };

    void lookupBarcode();

    return () => {
      controller.abort();
    };
  }, [barcode]);

  const handleRecordChange = (
    field: Exclude<keyof UPCItemRecord, "barcode">,
    value: string,
  ) => {
    setRecord((currentRecord) => ({
      ...currentRecord,
      [field]: value,
    }));
  };

  const saveItem = async () => {
    if (!databaseCheckComplete || savedItemId !== null) {
      return;
    }

    setIsSaving(true);
    setActionError("");

    try {
      const response = await fetch("/upcitem/api", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(record),
      });
      const payload = await response.json() as {
        id?: number;
        message?: string;
        detail?: string;
      };

      if (!response.ok || typeof payload.id !== "number") {
        const message = payload.message ?? "UPC item could not be saved.";
        setActionError(
          payload.detail ? `${message} Detail: ${payload.detail}` : message,
        );
        return;
      }

      setSavedItemId(payload.id);
      setLookupStatus("in_database");
    } catch (error) {
      setActionError(
        error instanceof Error
          ? `UPC item could not be saved. Detail: ${error.message}`
          : "UPC item could not be saved.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const deleteItem = async () => {
    if (savedItemId === null) {
      return;
    }

    setIsDeleting(true);
    setActionError("");

    try {
      const response = await fetch(`/upcitem/api/${savedItemId}`, {
        method: "DELETE",
      });
      const payload = await response.json() as {
        message?: string;
        detail?: string;
      };

      if (!response.ok) {
        const message = payload.message ?? "UPC item could not be deleted.";
        setActionError(
          payload.detail ? `${message} Detail: ${payload.detail}` : message,
        );
        return;
      }

      onDelete();
    } catch (error) {
      setActionError(
        error instanceof Error
          ? `UPC item could not be deleted. Detail: ${error.message}`
          : "UPC item could not be deleted.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const statusLabel = {
    pending: "Looking up",
    success: "Lookup complete",
    failure: "Lookup failed",
    in_database: "In database",
  }[lookupStatus];

  return (
    <article className="w-full space-y-4 rounded border border-zinc-300 p-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <div className="min-w-0 space-y-4">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm text-zinc-600">Barcode: {barcode}</p>
              <h2 className="truncate font-medium">
                {record.title || "Untitled item"}
              </h2>
              <p role="status" className="text-sm">
                Lookup status: {statusLabel}
              </p>
            </div>
            {lookupStatus !== "pending" && savedItemId !== null && (
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void deleteItem()}
                className="rounded bg-red-700 px-4 py-2 text-white disabled:opacity-50"
              >
                {isDeleting ? "Deleting..." : "Delete item"}
              </button>
            )}
            {lookupStatus !== "pending"
              && savedItemId === null
              && databaseCheckComplete && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void saveItem()}
                  className="rounded bg-green-700 px-4 py-2 text-white disabled:opacity-50"
                >
                  {isSaving ? "Saving..." : "Save item"}
                </button>
              )}
          </header>

          {lookupError && (
            <p role="alert" className="rounded border border-red-300 px-3 py-2">
              Lookup error: {lookupError}
            </p>
          )}
        </div>
        <ImageUrlPreview
          imageUrl={record.imageUrl}
          alt={`Image preview for ${record.title || barcode}`}
          showPlaceholder
          className="w-full max-w-48 justify-self-end"
        />
      </div>

      {lookupStatus !== "pending" && (
        <details className="rounded border border-zinc-200 px-3 py-2">
          <summary className="cursor-pointer font-medium">
            Review or edit item details
          </summary>
          <section className="grid gap-4 pt-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block font-medium">Title</span>
              <input
                type="text"
                value={record.title}
                disabled={savedItemId !== null}
                onChange={(event) => handleRecordChange(
                  "title",
                  event.target.value,
                )}
                className="w-full rounded border px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium">Brand</span>
              <input
                type="text"
                value={record.brand}
                disabled={savedItemId !== null}
                onChange={(event) => handleRecordChange(
                  "brand",
                  event.target.value,
                )}
                className="w-full rounded border px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium">Category</span>
              <input
                type="text"
                value={record.category}
                disabled={savedItemId !== null}
                onChange={(event) => handleRecordChange(
                  "category",
                  event.target.value,
                )}
                className="w-full rounded border px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium">Model</span>
              <input
                type="text"
                value={record.model}
                disabled={savedItemId !== null}
                onChange={(event) => handleRecordChange(
                  "model",
                  event.target.value,
                )}
                className="w-full rounded border px-3 py-2"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block font-medium">Description</span>
              <textarea
                value={record.description}
                disabled={savedItemId !== null}
                onChange={(event) => handleRecordChange(
                  "description",
                  event.target.value,
                )}
                className="min-h-24 w-full rounded border px-3 py-2"
              />
            </label>
            <ImageUrlField
              imageUrl={record.imageUrl}
              disabled={savedItemId !== null}
              onImageUrlChange={(imageUrl) => handleRecordChange(
                "imageUrl",
                imageUrl,
              )}
            />
          </section>
        </details>
      )}

      {actionError && (
        <p role="alert" className="rounded border border-red-300 px-3 py-2">
          {actionError}
        </p>
      )}
    </article>
  );
};

export { UPCItemLookup };
