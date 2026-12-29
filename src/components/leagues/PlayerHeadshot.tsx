"use client";

import { useState } from "react";

export function PlayerHeadshot({ src }: { src: string }) {
  const [hasError, setHasError] = useState(false);

  const boxClassName = "h-10 w-10 flex-shrink-0 border-2 border-card-border/70";

  if (hasError) {
    return <div data-testid="player-headshot-placeholder" className={`${boxClassName} bg-card-border/10`} />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- Sleeper CDN headshot, see TeamCard.tsx for why not next/image
    <img
      src={src}
      alt=""
      loading="lazy"
      data-testid="player-headshot-image"
      onError={() => setHasError(true)}
      className={`${boxClassName} object-cover`}
    />
  );
}
