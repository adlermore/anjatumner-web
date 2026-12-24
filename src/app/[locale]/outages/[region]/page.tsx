import { notFound } from "next/navigation";

import { OutagesPage, outagesMetadata } from "@/components/outages/outages-page";
import { SCOPE_SLUGS, scopeFromSlug } from "@/lib/outages/regions";

// An unknown place must answer "404", so the page waits for the address
// instead of first sending a shell (see `instant` in the Next.js docs).
export const instant = false;

/** One page per place: Yerevan, its twelve districts and the ten provinces. */
export function generateStaticParams() {
  return SCOPE_SLUGS.map((region) => ({ region }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/outages/[region]">) {
  const scope = scopeFromSlug((await params).region);
  return scope ? outagesMetadata(scope) : {};
}

/** The outages of one place, e.g. /outages/arabkir. */
export default async function PlaceOutagesPage({
  params,
}: PageProps<"/[locale]/outages/[region]">) {
  const scope = scopeFromSlug((await params).region);
  if (!scope) notFound();

  return <OutagesPage scope={scope} />;
}
