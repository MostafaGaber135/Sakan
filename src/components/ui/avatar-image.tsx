'use client';

import { useState, type ReactNode } from 'react';

type AvatarImageProps = {
  src: string;
  alt: string;
  className: string;
  fallback: ReactNode;
};

/** A finished load with no pixels: the request failed or the file is not an image. */
export function isBrokenImage(image: Pick<HTMLImageElement, 'complete' | 'naturalWidth'>) {
  return image.complete && image.naturalWidth === 0;
}

export function AvatarImage({ src, alt, className, fallback }: AvatarImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (failedSrc === src) {
    return fallback;
  }
  // The server-rendered <img> starts loading before React hydrates. If it fails first, onError
  // never runs, so the element is also checked as soon as React attaches to it.
  const checkLoaded = (image: HTMLImageElement | null) => {
    if (image && isBrokenImage(image)) {
      setFailedSrc(src);
    }
  };
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={checkLoaded}
      src={src}
      alt={alt}
      className={className}
      onError={() => setFailedSrc(src)}
    />
  );
}
