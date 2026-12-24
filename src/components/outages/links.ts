import type { MouseEvent } from "react";

/**
 * Places are real links, so they can be opened in a new tab. A plain click
 * changes the page in place instead; a click with a modifier key is left to
 * the browser.
 */
export const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
