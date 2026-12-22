"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm, type FieldError as FormFieldError } from "react-hook-form";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SUPPORT_EMAIL } from "@/lib/site";
import {
  ADDRESS_MAX,
  buildSupportMailto,
  MESSAGE_MAX,
  MESSAGE_MIN,
  SUPPORT_TOPICS,
  supportSchema,
  type SupportErrorKey,
  type SupportValues,
} from "@/lib/support";
import { cn } from "@/lib/utils";

/** The fields in the order they appear on screen. */
const FIELD_ORDER = ["topic", "address", "message"] as const;

/** How long "Copy address" keeps saying that the address was copied. */
const COPIED_MS = 2000;

// The two labels of "Copy address" cross-fade; a little blur hides the overlap.
const LABEL = "transition-[opacity,filter] duration-200 ease-out";
const LABEL_HIDDEN = "opacity-0 blur-[2px]";

/**
 * "Write to support": a short form (react-hook-form + yup) in a dialog.
 * Sending opens the visitor's mail app with the letter already written;
 * see `buildSupportMailto` for why, and for where an API call would go.
 */
export function SupportDialog() {
  const t = useTranslations("Support");
  const common = useTranslations("Common");
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(copiedTimer.current), []);

  const form = useForm({
    resolver: yupResolver(supportSchema),
    defaultValues: { address: "", message: "" },
    // Done by hand below: the library goes by registration order, not screen order.
    shouldFocusError: false,
  });
  const { errors } = form.formState;

  /** The schema reports message keys; this turns one into a sentence. */
  const errorText = (error: FormFieldError | undefined) =>
    error?.message
      ? t(`errors.${error.message as SupportErrorKey}`, {
          min: MESSAGE_MIN,
          max: error.message === "address" ? ADDRESS_MAX : MESSAGE_MAX,
        })
      : null;

  const topics = Object.fromEntries(
    SUPPORT_TOPICS.map((topic) => [topic, t(`topic.options.${topic}`)]),
  );

  const onValid = (values: SupportValues) => {
    window.location.assign(buildSupportMailto(values, topics[values.topic]));
    toast.success(t("toast.ready"));
    setOpen(false);
    form.reset();
  };

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      // Confirm on the button itself: a toast would cover the form.
      setCopied(true);
      clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), COPIED_MS);
    } catch {
      toast.error(t("toast.copyFailed", { email: SUPPORT_EMAIL }));
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>{t("title")}</DialogTrigger>

      <DialogContent
        closeLabel={common("close")}
        className="gap-4 p-5 sm:max-w-[30rem] sm:gap-5 sm:p-6"
      >
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("text")}</DialogDescription>
        </DialogHeader>

        <form
          noValidate
          className="grid gap-4 sm:gap-5"
          onSubmit={form.handleSubmit(onValid, (invalid) => {
            const first = FIELD_ORDER.find((name) => invalid[name]);
            if (first) form.setFocus(first);
          })}
        >
          <FieldGroup>
            <Controller
              name="topic"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="support-topic">{t("topic.label")}</FieldLabel>
                  <Select
                    items={topics}
                    name={field.name}
                    value={field.value ?? null}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger
                      ref={field.ref}
                      id="support-topic"
                      className="w-full"
                      aria-invalid={fieldState.invalid}
                      onBlur={field.onBlur}
                    >
                      <SelectValue placeholder={t("topic.placeholder")} />
                    </SelectTrigger>
                    <SelectContent alignItemWithTrigger={false}>
                      {SUPPORT_TOPICS.map((topic) => (
                        <SelectItem key={topic} value={topic}>
                          {topics[topic]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError>{errorText(fieldState.error)}</FieldError>
                </Field>
              )}
            />

            <Field data-invalid={Boolean(errors.address)}>
              <FieldLabel htmlFor="support-address">{t("address.label")}</FieldLabel>
              <Input
                id="support-address"
                autoComplete="street-address"
                placeholder={t("address.placeholder")}
                aria-invalid={Boolean(errors.address)}
                {...form.register("address")}
              />
              <FieldError>{errorText(errors.address)}</FieldError>
            </Field>

            <Field data-invalid={Boolean(errors.message)}>
              <FieldLabel htmlFor="support-message">{t("message.label")}</FieldLabel>
              <Textarea
                id="support-message"
                placeholder={t("message.placeholder")}
                aria-invalid={Boolean(errors.message)}
                {...form.register("message")}
              />
              <FieldError>{errorText(errors.message)}</FieldError>
            </Field>
          </FieldGroup>

          <p className="text-[13px] leading-normal text-dim">{t("hint")}</p>

          {/* One row when both labels fit, otherwise stacked with the main button on top. */}
          <DialogFooter className="flex-row flex-wrap-reverse">
            <Button
              type="button"
              variant="outline"
              className="relative flex-1"
              onClick={copyAddress}
            >
              {/* Both labels share one box, so the button never changes width. */}
              <span className={cn(LABEL, copied && LABEL_HIDDEN)}>{t("copy")}</span>
              <span
                aria-hidden
                className={cn(
                  LABEL,
                  "absolute inset-0 flex items-center justify-center gap-1.5 text-brand-ink",
                  !copied && LABEL_HIDDEN,
                )}
              >
                <CheckIcon strokeWidth={3} />
                {t("copied")}
              </span>
            </Button>
            <span role="status" className="sr-only">
              {copied ? t("copied") : ""}
            </span>
            <Button type="submit" className="flex-1">
              {t("submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
