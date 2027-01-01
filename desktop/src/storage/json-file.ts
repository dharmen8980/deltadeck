// Small JSON files in userData (settings, window bounds). Written atomically (tmp + rename);
// a missing or corrupt file reads as null.

import fs from "node:fs";
import path from "node:path";
import { app } from "electron";
import { PRIVATE_FILE_MODE } from "../constants/fs";

export const userFile = (name: string) => path.join(app.getPath("userData"), name);

export function readJson(file: string): unknown {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

export function writeJson(file: string, value: unknown): void {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n", { mode: PRIVATE_FILE_MODE });
    fs.renameSync(tmp, file);
  } catch (e) {
    console.error(`could not write ${file}:`, e);
  }
}
