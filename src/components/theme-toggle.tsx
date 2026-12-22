"use client";

import { Icon } from "@/components/icon";
import { toggleTheme, useIsDark } from "@/components/theme";

/** The power button in the header: "switches the lights" of the whole page. */
export function PowerButton({ label }: { label: string }) {
  const dark = useIsDark();
  return (
    <button
      className="power"
      type="button"
      aria-pressed={dark}
      aria-label={label}
      title={label}
      onClick={toggleTheme}
    >
      <Icon name="power" />
    </button>
  );
}

/** The same action as a sun / moon switch, used in the "Dark mode" card. */
export function ThemeSwitch({ label }: { label: string }) {
  const dark = useIsDark();
  return (
    <button
      className="switch"
      type="button"
      aria-pressed={dark}
      aria-label={label}
      onClick={toggleTheme}
    >
      <i>
        <Icon name="sun" />
        <Icon name="moon" />
      </i>
    </button>
  );
}
