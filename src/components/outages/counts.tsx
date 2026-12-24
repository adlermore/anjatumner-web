import { Icon } from "@/components/icon";
import type { Scope } from "@/lib/outages/types";
import type { Utility } from "@/lib/site";

/** What a place has in the current list: by kind, and by utility. */
export type Tally = { emergency: number; planned: number } & Record<Utility, number>;
export type Tallies = Partial<Record<Scope, Tally>>;

/** The two numbers of a place, each with the sign of its kind. */
export function Counts({ tally }: { tally: Pick<Tally, "emergency" | "planned"> }) {
  return (
    <span className="omap-n">
      {tally.emergency > 0 ? (
        <b className="r">
          <Icon name="warn" />
          {tally.emergency}
        </b>
      ) : null}
      {tally.planned > 0 ? (
        <b className="a">
          <Icon name="cal" />
          {tally.planned}
        </b>
      ) : null}
    </span>
  );
}
