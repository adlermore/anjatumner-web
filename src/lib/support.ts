import * as yup from "yup";

import { SUPPORT_EMAIL } from "./site";

/** Topics of a support request; their labels live in the messages. */
export const SUPPORT_TOPICS = ["wrong", "missing", "alerts", "subscription", "other"] as const;
export type SupportTopic = (typeof SUPPORT_TOPICS)[number];

export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 1500;
export const ADDRESS_MAX = 160;

/**
 * Validation rules of the support form. Error messages are message keys
 * (`Support.errors.*`), so the form shows them in the page's language.
 */
export const supportSchema = yup.object({
  topic: yup
    .string()
    .oneOf([...SUPPORT_TOPICS], "topic")
    .required("topic"),
  address: yup.string().trim().max(ADDRESS_MAX, "address").default(""),
  message: yup.string().trim().required("required").min(MESSAGE_MIN, "min").max(MESSAGE_MAX, "max"),
});

export type SupportValues = yup.InferType<typeof supportSchema>;
export type SupportErrorKey = "topic" | "address" | "required" | "min" | "max";

/**
 * There is no server endpoint for support requests yet, so the form hands a
 * ready email to the visitor's mail app. When the API exists, replace this
 * function with a request to it; the form itself does not need to change.
 */
export function buildSupportMailto(values: SupportValues, topicLabel: string): string {
  const body = [values.message, values.address && `\n— ${values.address}`]
    .filter(Boolean)
    .join("\n");
  const query = `subject=${encodeURIComponent(`Anjatumner — ${topicLabel}`)}&body=${encodeURIComponent(body)}`;
  return `mailto:${SUPPORT_EMAIL}?${query}`;
}
