import type messages from "../messages/hy.json";
import type { routing } from "./i18n/routing";

// Makes locales and message keys type-checked everywhere next-intl is used.
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
  }
}
