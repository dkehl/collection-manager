"use client";

import { useState } from "react";

type ImageUrlPreviewProps = {
  imageUrl: string;
  alt?: string;
  className?: string;
  showPlaceholder?: boolean;
};

const ImageUrlPreview = ({
  imageUrl,
  alt = "Image preview",
  className = "",
  showPlaceholder = false,
}: ImageUrlPreviewProps) => {
  const [failedImageUrl, setFailedImageUrl] = useState("");

  if (!imageUrl && !showPlaceholder) {
    return null;
  }

  return (
    <div
      className={`flex aspect-[4/3] items-center justify-center overflow-hidden rounded border border-zinc-300 bg-zinc-50 ${className}`}
    >
      {imageUrl && failedImageUrl !== imageUrl ? (
        // External provider image hosts are dynamic, so Next.js remote image configuration is not assumed.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={alt}
          className="h-full w-full object-contain"
          onError={() => setFailedImageUrl(imageUrl)}
        />
      ) : (
        <p className="px-3 text-center text-sm text-zinc-600">
          {imageUrl ? "Image preview unavailable." : "No image available."}
        </p>
      )}
    </div>
  );
};

export { ImageUrlPreview };
