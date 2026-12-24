import { cn } from "@/lib/utils";

/**
 * The app's own filled glyphs (24 × 24). They take the text colour and size:
 * set `font-size` to scale one. shadcn/ui components use lucide-react instead.
 */
const PATHS = {
  bolt: "M13.5 2 5 13.5h5.2L9.5 22 19 10h-5.6z",
  drop: "M12 2.5S5.5 9.6 5.5 14.4a6.5 6.5 0 0 0 13 0C18.5 9.6 12 2.5 12 2.5zm-2.6 12a.9.9 0 0 1 1.8 0 1.7 1.7 0 0 0 1.7 1.7.9.9 0 0 1 0 1.8 3.5 3.5 0 0 1-3.5-3.5z",
  flame:
    "M12.6 2s.9 3.2-1.4 5.9C9 10.5 6 12 6 15.6A6 6 0 0 0 12 22a6 6 0 0 0 6-6.2c0-2.3-1.1-4.1-2.1-5.3-.3 1.4-1 2.2-1.9 2.7C14.6 9.8 14.3 5 12.6 2zM12 19.5a2.6 2.6 0 0 1-2.6-2.7c0-1.5 1.3-2.3 2.2-3.6.5 1.5 3 2.1 3 3.8A2.6 2.6 0 0 1 12 19.5z",
  home: "M12 3 2.5 11.2h2.7V20a1 1 0 0 0 1 1h3.9v-6h3.8v6h3.9a1 1 0 0 0 1-1v-8.8h2.7z",
  bell: "M12 22a2.3 2.3 0 0 0 2.3-2.2H9.7A2.3 2.3 0 0 0 12 22zm7-5.5-1.5-1.7V10a5.5 5.5 0 0 0-4.3-5.4V3.8a1.2 1.2 0 0 0-2.4 0v.8A5.5 5.5 0 0 0 6.5 10v4.8L5 16.5V18h14z",
  check: "M9.3 16.6 4.9 12.2 3.3 13.8l6 6L21 8.1l-1.6-1.6z",
  cal: "M7 2v2H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zm-2 8h14v9H5z",
  pin: "M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z",
  sliders:
    "M3 17v2h6v-2zm0-12v2h10V5zm10 16v-2h8v-2h-8v-2h-2v6zM7 9v2H3v2h4v2h2V9zm14 4v-2H11v2zm-6-4h2V7h4V5h-4V3h-2z",
  warn: "M12 2.6 22.4 20.5H1.6zM11 9v5.5h2V9zm0 7.2v2.1h2v-2.1z",
  clock: "M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1 4.5v6l4.6 2.8.9-1.5-3.5-2.1V6.5z",
  power: "M11 3h2v9h-2zm6.4 2.8-1.4 1.4a6.5 6.5 0 1 1-8 0L6.6 5.8a8.5 8.5 0 1 0 10.8 0z",
  chev: "M6.7 8.6 12 13.9l5.3-5.3 1.4 1.4L12 16.7 5.3 10z",
  moon: "M20.5 14.9A8.6 8.6 0 0 1 9.1 3.5a.7.7 0 0 0-.9-.9A10 10 0 1 0 21.4 15.8a.7.7 0 0 0-.9-.9z",
  sun: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v3h-2zm0 19h2v3h-2zM1 11h3v2H1zm19 0h3v2h-3zM4.2 5.6 5.6 4.2l2.1 2.1-1.4 1.4zm12.1 12.1 1.4-1.4 2.1 2.1-1.4 1.4zM4.2 18.4l2.1-2.1 1.4 1.4-2.1 2.1zM16.3 6.3l2.1-2.1 1.4 1.4-2.1 2.1z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg className={cn("ic", className)} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The app icon: a teal tile with the white arch and its amber "light". */
export function Logo({ className }: { className?: string }) {
  return (
    <svg className={cn("logo", className)} viewBox="0 0 300 300" aria-hidden="true">
      <rect width="300" height="300" rx="64" fill="#078070" />
      <g transform="translate(21 76) scale(0.86)">
        <path
          d="M150 8C168 8 181 21 192 39L296 154C300 159 298 166 290 166H246C234 166 225 160 219 149L176 82C168 68 160 60 150 60C140 60 132 68 124 82L81 149C75 160 66 166 54 166H10C2 166 0 159 4 154L108 39C119 21 132 8 150 8Z"
          fill="#FFF"
        />
        <circle cx="150" cy="126" r="28" fill="#FEC341" />
      </g>
    </svg>
  );
}
