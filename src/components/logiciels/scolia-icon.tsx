"use client";

import Image from "next/image";
import { useState } from "react";
import { AppTile } from "@/components/visuals/cover";

export function ScoliaIcon({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) return <AppTile name="SCOLIA Pro" className="size-14 sm:size-16" />;

  return (
    <Image
      src={src}
      width={64}
      height={64}
      alt=""
      unoptimized
      onError={() => setFailed(true)}
      className="size-14 shrink-0 rounded-xl object-contain sm:size-16"
    />
  );
}
