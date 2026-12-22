import { notFound } from "next/navigation";

// This page never draws anything itself, so there is no navigation to check
// for speed (see the `instant` route option in the Next.js docs).
export const instant = false;

// Any address that no other page handles: show the translated 404 page.
export default function CatchAllPage() {
  notFound();
}
