import { getOutageFeed } from "@/lib/outages/feed";

/**
 * The outage list as the pages use it. An open page asks for it every couple
 * of minutes, so it stays current without being reloaded. The list itself is
 * cached in `getOutageFeed`, so these requests never reach the app's server.
 */
export async function GET() {
  return Response.json(await getOutageFeed());
}
