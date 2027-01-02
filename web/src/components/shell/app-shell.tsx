"use client";

import { useEffect, useState } from "react";
import { SkeletonStack } from "@/components/common/states";
import { BasketProvider } from "@/components/review/basket-context";
import { NoRootView } from "@/components/roots/no-root-view";
import { LayoutProvider } from "@/components/shell/layout-provider";
import { Shell } from "@/components/shell/shell";
import { Skeleton } from "@/components/ui/skeleton";
import { api, type AppConfig } from "@/lib/api";
import { configureRootsClient } from "@/lib/roots/roots-api";

/** Loads the config first: with no folder selected the tree/content APIs answer 409, so don't mount them. */
export function AppShell() {
  const [loaded, setLoaded] = useState<{ config: AppConfig | null } | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    api.config(ctrl.signal).then(
      (config) => {
        configureRootsClient(config.root_token);
        setLoaded({ config });
      },
      () => {
        // Unreachable server: the shell shows the usual errors and reconnects.
        if (!ctrl.signal.aborted) setLoaded({ config: null });
      },
    );
    return () => ctrl.abort();
  }, []);
  if (!loaded) {
    return (
      <div className="flex h-svh">
        <div className="w-80 space-y-2 border-r p-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-5 w-full" />
          ))}
        </div>
        <SkeletonStack className="flex-1 space-y-3 p-6" rows={["h-8 w-1/3", "h-4 w-2/3"]} />
      </div>
    );
  }
  if (loaded.config?.no_root) return <NoRootView switchEnabled={loaded.config.root_switch_enabled ?? false} />;
  return (
    <LayoutProvider>
      <BasketProvider pathPrefix={loaded.config?.repo_prefix ?? ""}>
        <Shell initialConfig={loaded.config} />
      </BasketProvider>
    </LayoutProvider>
  );
}
