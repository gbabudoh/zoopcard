"use client";

import { useState } from "react";

interface AvatarProps {
  src?: string | null;
  name: string;
  className?: string;
  alt?: string;
}

/**
 * Renders a circular avatar image and falls back to the user's initial
 * when `src` is missing or fails to load.
 */
export default function Avatar({ src, name, className = "", alt }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src) && failedSrc !== src;
  const initial = name.trim().charAt(0).toUpperCase() || "U";

  if (showImage && src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt ?? name}
        width={48}
        height={48}
        onError={() => setFailedSrc(src)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return <span aria-hidden="true">{initial}</span>;
}
