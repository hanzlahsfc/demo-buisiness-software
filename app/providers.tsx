"use client";

import type { ReactNode } from "react";
import { StoreProvider } from "@/lib/store";
import AppShell from "@/components/shell";

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <StoreProvider>
      <AppShell>{children}</AppShell>
    </StoreProvider>
  );
}
