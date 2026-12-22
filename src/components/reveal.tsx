"use client";

import { useInView } from "motion/react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from "react";

import { useNearViewport } from "@/hooks/use-browser-state";
import { cn } from "@/lib/utils";

type Tag = "div" | "section" | "header" | "article" | "ul" | "p" | "h2";

type RevealProps = Omit<HTMLAttributes<HTMLElement>, "children"> & {
  as?: Tag;
  children?: ReactNode;
  /** Position in a group: each next item starts 70 ms later. */
  index?: number;
  /** Fade and slide the element itself. Off when only its children animate. */
  fade?: boolean;
  /** Pause the element's endless CSS animations while it is off screen. */
  pauseOffscreen?: boolean;
};

/** `true` from the first time the element scrolls into view. */
export function useRevealed(ref: RefObject<Element | null>): boolean {
  return useInView(ref, { once: true, margin: "0px 0px -10% 0px", amount: 0.12 });
}

/**
 * Marks an element with `in` the first time it scrolls into view. The motion
 * itself is CSS transitions (src/styles), which stay smooth while the page is
 * busy. `done` follows when the entrance is over, so hover effects can take
 * over the same properties.
 */
export function Reveal({
  as: Component = "div",
  index = 0,
  fade = true,
  pauseOffscreen = false,
  className,
  style,
  children,
  ...rest
}: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  const seen = useRevealed(ref);
  const near = useNearViewport(ref);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!seen) return;
    const timer = setTimeout(() => setDone(true), 1100 + index * 70);
    return () => clearTimeout(timer);
  }, [seen, index]);

  return (
    <Component
      // One ref type for every tag keeps the component simple.
      ref={ref as never}
      data-reveal={fade ? "" : undefined}
      className={cn(className, seen && "in", done && "done", pauseOffscreen && !near && "paused")}
      style={{ "--i": index, ...style } as CSSProperties}
      {...rest}
    >
      {children}
    </Component>
  );
}
