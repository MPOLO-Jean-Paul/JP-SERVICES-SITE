"use client";

import { useCallback, useState } from "react";
import { AppTile } from "@/components/visuals/cover";

export function ScoliaIcon({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  const checkImage = useCallback((image: HTMLImageElement | null) => {
    // An image can fail before React attaches its event handlers.
    if (image?.complete && image.naturalWidth === 0) setFailed(true);
  }, []);

  if (!src || failed) return <AppTile name="SCOLIA Pro" className="size-14 sm:size-16" />;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- Publication is checked on every request to the original image.
    <img
      ref={checkImage}
      src={src}
      width={64}
      height={64}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="size-14 shrink-0 rounded-xl object-contain sm:size-16"
    />
  );
}
