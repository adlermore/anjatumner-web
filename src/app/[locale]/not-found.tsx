import { useTranslations } from "next-intl";

import { Logo } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export default function NotFound() {
  const t = useTranslations("NotFound");

  return (
    <main className="grid min-h-svh place-items-center bg-deep px-6 py-24 text-center text-white">
      <div className="grid max-w-md justify-items-center gap-5">
        <Logo className="size-20" />
        <p className="font-display text-7xl leading-none font-extrabold tracking-tight text-amber">
          404
        </p>
        <h1 className="font-display text-3xl leading-tight font-extrabold tracking-tight">
          {t("title")}
        </h1>
        <p className="text-white/70">{t("text")}</p>
        <Link
          href="/"
          className={cn(
            buttonVariants({ size: "lg" }),
            "mt-2 bg-white text-deep hover:bg-amber focus-visible:ring-white/40",
          )}
        >
          {t("back")}
        </Link>
      </div>
    </main>
  );
}
