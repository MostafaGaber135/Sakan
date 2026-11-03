'use client';

import { useState, type ReactNode } from 'react';

type AvatarImageProps = {
  src: string;
  alt: string;
  className: string;
  fallback: ReactNode;
};

export function AvatarImage({ src, alt, className, fallback }: AvatarImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (failedSrc === src) {
    return fallback;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={className} onError={() => setFailedSrc(src)} />;
}
