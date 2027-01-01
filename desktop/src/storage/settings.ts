// App settings in userData/settings.json; a missing or corrupt file falls back to defaults.

import { MAX_PORT, MIN_USER_PORT } from "../constants/net";
import { SETTINGS_FILE } from "../constants/paths";
import { readJson, userFile, writeJson } from "./json-file";

export interface Settings {
  allowEdit: boolean; // false = --read-only for the server; default on
  port: number | null; // last viewer port, reused so the origin (and its localStorage) stays stable
}

const DEFAULTS: Settings = { allowEdit: true, port: null };

const validPort = (p: unknown): p is number =>
  Number.isInteger(p) && (p as number) >= MIN_USER_PORT && (p as number) <= MAX_PORT;

export function loadSettings(): Settings {
  const raw = readJson(userFile(SETTINGS_FILE)) as Partial<Settings> | null;
  return {
    allowEdit: raw?.allowEdit !== false,
    port: validPort(raw?.port) ? raw!.port! : DEFAULTS.port,
  };
}

export function saveSettings(s: Settings): void {
  writeJson(userFile(SETTINGS_FILE), s);
}
