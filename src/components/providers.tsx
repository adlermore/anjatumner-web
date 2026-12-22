"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { Toaster } from "react-hot-toast";

import { ThemeSync } from "@/components/theme";

/** Client-side services shared by every page. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    // "user": people who ask for reduced motion keep fades but lose movement.
    <MotionConfig reducedMotion="user">
      <ThemeSync />
      {children}
      <Toaster
        // Under the floating header, and away from the buttons people are pressing.
        position="top-center"
        containerStyle={{ top: 84 }}
        toastOptions={{
          duration: 4500,
          style: {
            maxWidth: 420,
            padding: "12px 16px",
            borderRadius: 18,
            background: "var(--surface)",
            color: "var(--ink)",
            border: "1px solid var(--line)",
            boxShadow: "var(--shadow-2)",
            font: "600 15px/1.4 var(--font-sans)",
          },
          success: { iconTheme: { primary: "var(--brand)", secondary: "var(--surface)" } },
          error: { iconTheme: { primary: "var(--red)", secondary: "var(--surface)" } },
        }}
      />
    </MotionConfig>
  );
}
