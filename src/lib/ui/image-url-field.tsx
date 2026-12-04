"use client";

import { ImageUrlPreview } from "./image-url-preview";

type ImageUrlFieldProps = {
  imageUrl: string;
  onImageUrlChange: (imageUrl: string) => void;
  disabled?: boolean;
};

const ImageUrlField = ({
  imageUrl,
  onImageUrlChange,
  disabled = false,
}: ImageUrlFieldProps) => {
  return (
    <div className="space-y-3 sm:col-span-2">
      <label className="block">
        <span className="mb-1 block font-medium">Image URL</span>
        <input
          type="url"
          value={imageUrl}
          disabled={disabled}
          onChange={(event) => onImageUrlChange(event.target.value)}
          className="w-full rounded border px-3 py-2"
        />
      </label>
      <ImageUrlPreview
        imageUrl={imageUrl}
        className="max-h-80 w-full"
      />
    </div>
  );
};

export { ImageUrlField };
