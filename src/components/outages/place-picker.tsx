"use client";

import { Popover } from "@base-ui/react/popover";
import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Icon } from "@/components/icon";
import { isDistrict, regionKey } from "@/lib/outages/regions";
import { DISTRICTS, PROVINCES, type Scope } from "@/lib/outages/types";

import { Counts, type Tallies } from "./armenia-map";
import { isPlainClick } from "./links";

type PlacePickerProps = {
  scope: Scope | null;
  /** What the list would hold for each place, as on the map. */
  tallies: Tallies;
  hrefFor: (scope: Scope | null) => string;
  onSelect: (scope: Scope | null) => void;
  /** Lights a place on the map while its name is under the pointer. */
  onHover: (scope: Scope | null) => void;
};

/**
 * The chosen place as a button, and every place by name behind it: the map in
 * words. This is how a keyboard or a screen reader chooses a place, and how
 * anyone does who does not know where a district is on the map.
 */
export function PlacePicker({ scope, tallies, hrefFor, onSelect, onHover }: PlacePickerProps) {
  const t = useTranslations("Live");
  const regions = useTranslations("Regions");
  const [open, setOpen] = useState(false);

  const name = (id: Scope) => regions(regionKey(id));

  function place(id: Scope | null, label: string) {
    const tally = id ? tallies[id] : undefined;
    const busy = tally !== undefined && tally.emergency + tally.planned > 0;
    return (
      <a
        href={hrefFor(id)}
        aria-current={scope === id ? "true" : undefined}
        aria-label={
          id && busy
            ? t("map.place", { place: label, emergency: tally.emergency, planned: tally.planned })
            : undefined
        }
        onClick={(event) => {
          if (!isPlainClick(event)) return;
          event.preventDefault();
          setOpen(false);
          onHover(null);
          onSelect(id);
        }}
        onPointerEnter={() => onHover(id)}
        onPointerLeave={() => onHover(null)}
        onFocus={() => onHover(id)}
        onBlur={() => onHover(null)}
      >
        <span>{label}</span>
        {busy ? <Counts tally={tally} /> : null}
      </a>
    );
  }

  return (
    <div className="ox-where" data-on={scope !== null || undefined}>
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) onHover(null);
        }}
      >
        <Popover.Trigger className="ox-place">
          <Icon name="pin" />
          <span>
            <span className="sr-only">{t("scope.pick")}: </span>
            {scope === null
              ? t("scope.all")
              : isDistrict(scope)
                ? `${name("yerevan")} · ${name(scope)}`
                : name(scope)}
          </span>
          <Icon name="chev" />
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Positioner
            className="pp-at"
            side="bottom"
            align="start"
            sideOffset={8}
            collisionPadding={12}
          >
            <Popover.Popup className="pp" aria-label={t("scope.pick")}>
              <nav aria-label={t("scope.pick")}>
                <div className="pp-top">{place(null, t("scope.all"))}</div>

                <h3>{name("yerevan")}</h3>
                <div className="pp-top">{place("yerevan", t("map.allYerevan"))}</div>
                <ul>
                  {DISTRICTS.map((id) => (
                    <li key={id}>{place(id, name(id))}</li>
                  ))}
                </ul>

                <h3>{t("about.provinces")}</h3>
                <ul>
                  {PROVINCES.map((id) => (
                    <li key={id}>{place(id, name(id))}</li>
                  ))}
                </ul>
              </nav>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>

      {scope !== null ? (
        <button
          type="button"
          className="ox-where-x"
          aria-label={t("scope.clear")}
          onClick={() => onSelect(null)}
        >
          <XIcon aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
