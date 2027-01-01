// The Python viewer server as a child process. Dev: `uv run --project <repo> deltadeck`; packaged: the
// PyInstaller onedir binary in resources/server. It gets --desktop, the bridge URL/token in its
// env and stdin as a pipe that stays open: closing it (or our death) tells it to exit. It reports
// `DELTADECK_READY http://127.0.0.1:P/` on stdout once it accepts connections. Output goes to userData/logs.

import { ChildProcess, spawn } from "node:child_process";
import {
  CHILD_ENV, ENV_PREFIX, LEGACY_ENV_PREFIX, SCRUBBED_ENV_KEYS, SCRUBBED_NODE_ENV,
} from "../constants/env";
import {
  READY_RE, READY_TIMEOUT_MS, STDOUT_BUFFER_KEEP, STDOUT_BUFFER_MAX, STOP_GRACE_MS, TERM_GRACE_MS,
} from "../constants/server";
import { MS_PER_SECOND } from "../constants/time";
import { ensureDataDir } from "../storage/paths";
import { serverCommand, uiDir } from "./command";
import { openLog } from "./server-log";

export interface ServerOptions {
  port: number;
  allowEdit: boolean;
  bridgeUrl: string;
  bridgeToken: string;
  onExit: (code: number | null, signal: NodeJS.Signals | null) => void; // unexpected exit only
}

export class ServerProcess {
  private child: ChildProcess | null = null;
  private stopping = false;
  private exited: Promise<void> = Promise.resolve();

  /** Spawn and resolve with the viewer URL once DELTADECK_READY arrives (reject on timeout / early exit). */
  start(o: ServerOptions): Promise<string> {
    const { cmd, args, cwd, env } = serverCommand();
    const dataDir = ensureDataDir();
    const argv = [...args, "--desktop", "--port", String(o.port), "--ui-dir", uiDir(), "--data-dir", dataDir];
    if (!o.allowEdit) argv.push("--read-only");
    const log = openLog();
    log.write(`\n--- ${new Date().toISOString()} starting: ${cmd} ${argv.join(" ")}\n`);
    const childEnv: NodeJS.ProcessEnv = { ...process.env, ...env, [CHILD_ENV.desktop]: "1",
      [CHILD_ENV.bridgeUrl]: o.bridgeUrl, [CHILD_ENV.bridgeToken]: o.bridgeToken, [CHILD_ENV.unbuffered]: "1" };
    for (const k of SCRUBBED_NODE_ENV) delete childEnv[k];
    // DOCS_VIEWER_*: the former prefix, still read by the server as a fallback
    for (const p of [ENV_PREFIX, LEGACY_ENV_PREFIX]) {
      for (const k of SCRUBBED_ENV_KEYS) delete childEnv[p + k];
    }
    this.stopping = false;
    const child = spawn(cmd, argv, { cwd, env: childEnv, stdio: ["pipe", "pipe", log.fd], detached: false });
    this.child = child;
    child.stdin!.on("error", () => undefined); // EPIPE once the child is gone
    this.exited = new Promise((r) => child.once("exit", () => r()));

    return new Promise<string>((resolve, reject) => {
      let ready = false, buf = "";
      const fail = (msg: string) => {
        if (ready) return;
        ready = true;
        clearTimeout(timer);
        reject(new Error(msg));
      };
      const timer = setTimeout(() => fail(`the viewer server did not start within ${READY_TIMEOUT_MS / MS_PER_SECOND}s`), READY_TIMEOUT_MS);
      child.stdout!.on("data", (d: Buffer) => {
        log.write(d);
        if (ready) return;
        buf += d.toString("utf8");
        let i: number;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i);
          buf = buf.slice(i + 1);
          const m = READY_RE.exec(line);
          if (m && Number(m[2]) === o.port) {
            ready = true;
            clearTimeout(timer);
            resolve(m[1]);
            return;
          }
        }
        if (buf.length > STDOUT_BUFFER_MAX) buf = buf.slice(-STDOUT_BUFFER_KEEP);
      });
      child.once("close", () => log.close()); // after exit and once stdout is drained
      child.once("error", (e) => {
        log.write(`--- spawn failed: ${e.message}\n`);
        log.close();
        fail(`could not start the viewer server: ${e.message}`);
      });
      child.once("exit", (code, signal) => {
        log.write(`--- exited (code ${code}, signal ${signal})\n`);
        if (this.child === child) this.child = null;
        if (!ready) fail(`the viewer server exited during startup (code ${code ?? signal})`);
        else if (!this.stopping) o.onExit(code, signal);
      });
    });
  }

  /** Close stdin, wait up to STOP_GRACE_MS, then SIGTERM, then SIGKILL. */
  async stop(): Promise<void> {
    const child = this.child;
    if (!child) return;
    this.stopping = true;
    const waitExit = (ms: number) => Promise.race([this.exited.then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), ms))]);
    child.stdin?.end();
    if (await waitExit(STOP_GRACE_MS)) return;
    child.kill("SIGTERM");
    if (await waitExit(TERM_GRACE_MS)) return;
    child.kill("SIGKILL");
    await waitExit(TERM_GRACE_MS);
  }
}
