"use client";

import { SidebarProvider } from "@/components/ui/sidebar";
import { READING_MAX, SIDEBAR_SPEC } from "@/lib/layout/panel-size";
import { usePanelWidth, useReadingWidth } from "@/lib/prefs/layout-prefs";

/** The sidebar provider with the saved sidebar width and reading width as CSS variables (resize-handle.tsx; the contents panel sets its own). */
export function LayoutProvider({ children }: { children: React.ReactNode }) {
  const sidebar = usePanelWidth(SIDEBAR_SPEC);
  const reading = useReadingWidth();
  return (
    <SidebarProvider
      style={{
        ["--sidebar-width" as string]: `${sidebar}px`,
        ["--reading-width" as string]: READING_MAX[reading],
        ["--header-h" as string]: "3.5rem",
      }}
    >
      {children}
    </SidebarProvider>
  );
}
