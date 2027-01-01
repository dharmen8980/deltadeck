// userData/logs/server.log: rotated once past SERVER_LOG_MAX_BYTES, shared with the server child.

import fs from "node:fs";
import { PRIVATE_FILE_MODE } from "../constants/fs";
import { LOG_ROTATE_SUFFIX } from "../constants/paths";
import { SERVER_LOG_MAX_BYTES } from "../constants/server";
import { logFile, logsDir } from "../storage/paths";

export interface ServerLog {
  fd: number;
  write(d: string | Buffer): void;
  close(): void;
}

/** Append-only log fd, shared with the child: its stderr is the file itself (not a pipe), so the
 * server can still log - and shut down cleanly - after we die; stdout is teed here by us. */
export function openLog(): ServerLog {
  fs.mkdirSync(logsDir(), { recursive: true });
  try {
    if (fs.statSync(logFile()).size > SERVER_LOG_MAX_BYTES) fs.renameSync(logFile(), `${logFile()}${LOG_ROTATE_SUFFIX}`);
  } catch {
    /* no log yet */
  }
  const fd = fs.openSync(logFile(), "a", PRIVATE_FILE_MODE);
  let open = true;
  return {
    fd,
    write: (d) => {
      try {
        if (open) typeof d === "string" ? fs.writeSync(fd, d) : fs.writeSync(fd, d);
      } catch {
        /* disk full etc.: drop */
      }
    },
    close: () => {
      if (open) fs.closeSync(fd);
      open = false;
    },
  };
}
