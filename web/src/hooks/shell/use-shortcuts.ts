"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useHotkey } from "@/hooks/use-hotkey";
import { goBack, goForward } from "@/hooks/use-route";
import { useWindowEvent } from "@/hooks/use-window-event";
import { menuEchoFilter } from "@/lib/find/keys";
import { APP_COMMAND_EVENT, appKeyAction, isAppCommand, type AppCommand } from "@/lib/keys/app-keys";
import { isMacPlatform, isTypingTarget, modalOpen } from "@/lib/keys/keys";

/** Keyboard: "/" and Cmd/Ctrl-K open search. */
export function useSearchHotkey(setSearchOpen: Dispatch<SetStateAction<boolean>>) {
  useHotkey(
    useCallback(
      (e: KeyboardEvent) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          setSearchOpen((o) => !o);
          return;
        }
        if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTypingTarget(e.target)) {
          e.preventDefault();
          setSearchOpen(true);
        }
      },
      [setSearchOpen],
    ),
  );
}

/** Keyboard: Cmd/Ctrl+I edits the open file (`edit`, absent when Edit is not offered); in the
 * desktop app Cmd/Ctrl+[ / ] go back / forward (a browser has its own keys for those). The desktop
 * menu has the same items: its command right after a key the page saw is that key's echo. */
export function useAppShortcuts({ edit, done, desktop }: { edit?: () => void; done?: () => void; desktop: boolean }) {
  const commandsRef = useRef<Partial<Record<AppCommand, () => void>>>({});
  useEffect(() => {
    commandsRef.current = { edit, done, back: goBack, forward: goForward };
  }, [edit, done]);

  const [echo] = useState(() => menuEchoFilter<AppCommand>());
  useHotkey(
    useCallback(
      (e: KeyboardEvent) => {
        const action = appKeyAction(e, isMacPlatform());
        if (!action) return;
        if (action !== "edit" && !desktop) return;
        // recorded on repeats too: the menu accelerator fires again on each one
        echo.key(action);
        if (e.repeat) {
          if (!e.defaultPrevented && !isTypingTarget(e.target)) e.preventDefault();
          return;
        }
        // text fields (CodeMirror: Cmd+I selects, Cmd+[ / ] indent) keep their keys
        if (e.defaultPrevented || isTypingTarget(e.target) || modalOpen()) return;
        const run = commandsRef.current[action];
        if (!run) return;
        e.preventDefault();
        run();
      },
      [desktop, echo],
    ),
  );
  useWindowEvent(
    APP_COMMAND_EVENT,
    useCallback(
      (e: Event) => {
        const action = (e as CustomEvent<unknown>).detail;
        if (!isAppCommand(action) || !echo.menu(action) || modalOpen()) return;
        commandsRef.current[action]?.();
      },
      [echo],
    ),
  );
}
