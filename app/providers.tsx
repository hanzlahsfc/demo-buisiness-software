"use client";

import type { ReactNode } from "react";
import { StoreProvider } from "@/lib/store";
import AppShell from "@/components/shell";
import ServiceWorkerCleanup from "@/components/service-worker-cleanup";

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <StoreProvider>
      <ServiceWorkerCleanup />
      <AppShell>{children}</AppShell>
    </StoreProvider>
  );
}
