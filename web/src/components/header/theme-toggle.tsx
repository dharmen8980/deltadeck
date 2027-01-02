"use client";

import { useTheme } from "next-themes";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { TooltipButton } from "@/components/common/tooltip-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CODE_THEMES, CODE_THEME_LABELS, parseCodeTheme } from "@/lib/highlight/code-theme";
import { codeThemePref, useCodeTheme } from "@/lib/highlight/code-theme-pref";

/** Appearance (light, dark, system) and the code theme. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const codeTheme = useCodeTheme();
  return (
    <DropdownMenu>
      <TooltipButton label="Theme" trigger={DropdownMenuTrigger}>
        <SunIcon className="dark:hidden" />
        <MoonIcon className="hidden dark:block" />
      </TooltipButton>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Appearance</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
          <DropdownMenuRadioItem value="light">
            <SunIcon /> Light
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <MoonIcon /> Dark
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <MonitorIcon /> System
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">Code theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={codeTheme} onValueChange={(v) => codeThemePref.set(parseCodeTheme(v))}>
          {CODE_THEMES.map((c) => (
            <DropdownMenuRadioItem key={c} value={c}>
              {CODE_THEME_LABELS[c]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
