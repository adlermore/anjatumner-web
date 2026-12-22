import createMiddleware from "next-intl/middleware";

import { routing } from "./i18n/routing";

// Serves "/" as Armenian and redirects "/hy" to "/".
export default createMiddleware(routing);

export const config = {
  // Everything except API routes, Next.js internals and files with an extension.
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
