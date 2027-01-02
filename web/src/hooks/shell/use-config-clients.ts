"use client";

import { useEffect } from "react";
import { api, type AppConfig } from "@/lib/api";
import { configureEditClient } from "@/lib/edit/edit-api";
import { reloadHome } from "@/lib/roots/reload-home";
import { configureRootsClient } from "@/lib/roots/roots-api";

/** Retries the config after a failed first load, and hands the roots and edit clients their tokens. */
export function useConfigClients(initialConfig: AppConfig | null, config: AppConfig | null, setConfig: (c: AppConfig) => void) {
  useEffect(() => {
    if (initialConfig) return; // the gate already loaded it; only retry after a failed load
    const ctrl = new AbortController();
    api
      .config(ctrl.signal)
      .then((c) => {
        if (c.no_root) reloadHome(); // the server came back with no folder: show the chooser
        else setConfig(c);
      })
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [initialConfig]); // eslint-disable-line react-hooks/exhaustive-deps -- setConfig is a state setter

  useEffect(() => {
    configureRootsClient(config?.root_token);
    if (!config?.edit_enabled || !config.edit_token) return;
    const rootPath = config.root_path ?? null;
    configureEditClient(config.edit_token, async () => {
      // The server may have restarted with a fresh token. Never adopt the token
      // of another folder: the same relative path would be written there.
      const c = await api.config();
      if (c.no_root || (c.root_path ?? null) !== rootPath) return null;
      return c.edit_enabled ? (c.edit_token ?? null) : null;
    });
  }, [config]);
}
