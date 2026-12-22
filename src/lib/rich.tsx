import type { ReactNode } from "react";

/**
 * Some messages mark the words to highlight with <mark>…</mark>.
 * `t.rich` covers single messages; these helpers cover messages kept in lists.
 */

/** Renders a message, turning <mark> into a real element. */
export function withMarks(text: string): ReactNode[] {
  return text
    .split(/(<mark>.*?<\/mark>)/)
    .filter(Boolean)
    .map((part, i) => {
      const marked = /^<mark>(.*)<\/mark>$/.exec(part);
      return marked ? <mark key={i}>{marked[1]}</mark> : part;
    });
}

/** Splits a headline into words, keeping a highlight and its punctuation whole. */
export function splitWords(line: string): string[] {
  return line.match(/<mark>.*?<\/mark>\S*|\S+/g) ?? [];
}

/** The same text without any tags, for metadata and structured data. */
export function plainText(text: string): string {
  return text.replace(/<[^>]+>/g, "");
}

/** Tag handlers for `t.rich`. */
export const mark = { mark: (chunks: ReactNode) => <mark>{chunks}</mark> };
