"use client";

import type { PointerEvent, ReactNode } from "react";

/**
 * A group of cards with one soft light that follows the mouse across all of
 * them. Each card gets the pointer position relative to itself in `--mx` and
 * `--my`; the glow itself is CSS (`.ucard::before`).
 */
export function Spotlight({ className, children }: { className?: string; children: ReactNode }) {
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") return;
    for (const card of event.currentTarget.children) {
      const box = card.getBoundingClientRect();
      (card as HTMLElement).style.setProperty("--mx", `${event.clientX - box.left}px`);
      (card as HTMLElement).style.setProperty("--my", `${event.clientY - box.top}px`);
    }
  };

  return (
    <div className={className} onPointerMove={onPointerMove}>
      {children}
    </div>
  );
}
