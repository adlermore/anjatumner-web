import type { CSSProperties, ReactNode } from "react";

import { Reveal } from "@/components/reveal";
import { cn } from "@/lib/utils";

/**
 * Section title in two parts: one huge word and a normal sentence under it.
 * The big word scales to the width of its column; `--n` (its length) keeps
 * long words on one line.
 */
export function SectionHeading({
  big,
  line,
  intro,
  className,
}: {
  big: string;
  line: ReactNode;
  intro?: ReactNode;
  className?: string;
}) {
  return (
    <Reveal as="header" fade={false} className={cn("sh", className)}>
      <h2>
        <span className="big" style={{ "--n": big.length } as CSSProperties}>
          <span>{big}</span>
        </span>
        <span className="line">{line}</span>
      </h2>
      {intro ? <p className="intro">{intro}</p> : null}
    </Reveal>
  );
}
