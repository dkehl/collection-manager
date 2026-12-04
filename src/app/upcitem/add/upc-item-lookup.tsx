"use client";

import {
  useEffect,
  useState,
} from "react";
import { ImageUrlField } from "@/lib/ui/image-url-field";

type UPCItemRecord = {
  barcode: string;
  title: string;
  description: string;
  brand: string;
  category: string;
  model: string;
  imageUrl: string;
};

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
  const [lookupStatus, setLookupStatus] = useState<
    "pending" | "success" | "failure"
  >("pending");
  const [lookupError, setLookupError] = useState("");
  const [actionError, setActionError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [savedItemId, setSavedItemId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const lookupBarcode = async () => {
      try {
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
            : "UPCItemDB lookup could not be reached.",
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

  return (
    <article className="space-y-4 rounded border border-zinc-300 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-medium">Barcode: {barcode}</h2>
        <p role="status" className="text-sm">
          {lookupStatus === "pending" && "Lookup pending"}
          {lookupStatus === "success" && "Lookup successful"}
          {lookupStatus === "failure" && "Lookup failed"}
          {savedItemId !== null && " · Saved"}
        </p>
      </header>

      {lookupError && (
        <p role="alert" className="rounded border border-red-300 px-3 py-2">
          Lookup error: {lookupError}
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block font-medium">Title</span>
          <input
            type="text"
            value={record.title}
            disabled={lookupStatus === "pending" || savedItemId !== null}
            onChange={(event) => handleRecordChange("title", event.target.value)}
            className="w-full rounded border px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="mb-1 block font-medium">Brand</span>
          <input
            type="text"
            value={record.brand}
            disabled={lookupStatus === "pending" || savedItemId !== null}
            onChange={(event) => handleRecordChange("brand", event.target.value)}
            className="w-full rounded border px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="mb-1 block font-medium">Category</span>
          <input
            type="text"
            value={record.category}
            disabled={lookupStatus === "pending" || savedItemId !== null}
            onChange={(event) => handleRecordChange("category", event.target.value)}
            className="w-full rounded border px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="mb-1 block font-medium">Model</span>
          <input
            type="text"
            value={record.model}
            disabled={lookupStatus === "pending" || savedItemId !== null}
            onChange={(event) => handleRecordChange("model", event.target.value)}
            className="w-full rounded border px-3 py-2"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block font-medium">Description</span>
          <textarea
            value={record.description}
            disabled={lookupStatus === "pending" || savedItemId !== null}
            onChange={(event) => handleRecordChange(
              "description",
              event.target.value,
            )}
            className="min-h-24 w-full rounded border px-3 py-2"
          />
        </label>
        <ImageUrlField
          imageUrl={record.imageUrl}
          disabled={lookupStatus === "pending" || savedItemId !== null}
          onImageUrlChange={(imageUrl) => handleRecordChange("imageUrl", imageUrl)}
        />
      </section>

      {actionError && (
        <p role="alert" className="rounded border border-red-300 px-3 py-2">
          {actionError}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={lookupStatus === "pending" || isSaving || savedItemId !== null}
          onClick={() => void saveItem()}
          className="rounded bg-green-700 px-4 py-2 text-white disabled:opacity-50"
        >
          {isSaving ? "Saving..." : savedItemId !== null ? "Saved" : "Save item"}
        </button>
        <button
          type="button"
          disabled={savedItemId === null || isDeleting}
          onClick={() => void deleteItem()}
          className="rounded bg-red-700 px-4 py-2 text-white disabled:opacity-50"
        >
          {isDeleting ? "Deleting..." : "Delete item"}
        </button>
      </div>
    </article>
  );
};

export { UPCItemLookup };
