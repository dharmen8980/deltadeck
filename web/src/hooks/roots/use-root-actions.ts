"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useWindowEvent } from "@/hooks/use-window-event";
import { errorMessage } from "@/lib/api";
import { PICK_EVENT as PICK_FOLDER_EVENT } from "@/lib/desktop/contract";
import { folderName } from "@/lib/roots/folder-name";
import { reloadHome } from "@/lib/roots/reload-home";
import { rootsApi, type RootsInfo } from "@/lib/roots/roots-api";

export interface RootActionOpts {
  /** Return false to abort a switch (e.g. the user kept their unsaved edits). */
  beforeSwitch?: () => boolean;
  /** Called right before the page reloads into the new folder. */
  onLeave?: () => void;
}

/** Recent folders + pick/switch/forget. A successful switch reloads the page at "/". */
export function useRootActions({ beforeSwitch, onLeave }: RootActionOpts = {}) {
  const [info, setInfo] = useState<RootsInfo | null>(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const inflight = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    inflight.current?.abort();
    const ctrl = new AbortController();
    inflight.current = ctrl;
    try {
      const r = await rootsApi.get(ctrl.signal);
      if (!ctrl.signal.aborted) setInfo(r);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      toast.error("Could not list recent folders", { description: errorMessage(e) });
    }
  }, []);
  useEffect(() => () => inflight.current?.abort(), []);

  const enter = useCallback(
    (path: string) => {
      onLeave?.();
      toast.success(`Opening ${folderName(path)}`, { description: path });
      reloadHome();
    },
    [onLeave],
  );

  const pick = useCallback(async () => {
    if (picking || (beforeSwitch && !beforeSwitch())) return;
    setPicking(true);
    const id = toast.loading("Waiting for the folder dialog...", {
      description: "Choose a folder in the system dialog. It may have opened behind this browser window.",
      duration: Infinity,
    });
    try {
      const r = await rootsApi.pick();
      if (r.cancelled) toast.dismiss(id);
      else {
        toast.dismiss(id);
        enter(r.current);
      }
    } catch (e) {
      toast.error("Could not choose a folder", { id, description: errorMessage(e), duration: 6000 });
    } finally {
      setPicking(false);
    }
  }, [picking, beforeSwitch, enter]);

  const switchTo = useCallback(
    async (path: string) => {
      if (busy || (beforeSwitch && !beforeSwitch())) return;
      setBusy(true);
      try {
        const r = await rootsApi.switch(path);
        enter(r.current ?? path);
      } catch (e) {
        toast.error("Could not open that folder", { description: errorMessage(e) });
        void load();
      } finally {
        setBusy(false);
      }
    },
    [busy, beforeSwitch, enter, load],
  );

  const forget = useCallback(async (path: string) => {
    try {
      await rootsApi.forget(path);
      setInfo((i) => (i ? { ...i, recent: i.recent.filter((p) => p !== path) } : i));
    } catch (e) {
      toast.error("Could not remove that folder", { description: errorMessage(e) });
    }
  }, []);

  return { info, load, picking, busy, pick, switchTo, forget };
}

/** Desktop app menu: same flow as "Choose folder..." (the server still opens the dialog). */
export function useMenuPick(pick: () => Promise<void>) {
  const pickRef = useRef(pick);
  useEffect(() => {
    pickRef.current = pick;
  }, [pick]);
  useWindowEvent(
    PICK_FOLDER_EVENT,
    useCallback(() => void pickRef.current(), []),
  );
}
