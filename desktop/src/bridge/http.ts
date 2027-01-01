// Bridge: a tiny HTTP server on 127.0.0.1 (OS-assigned port) that the Python server (--desktop)
// calls for the things it cannot do itself: the native folder dialog (/pick) and PDF rendering in
// Electron's Chromium (/pdf). POST + JSON only, Authorization: Bearer <32-byte random token>
// (constant-time compare), exact Host 127.0.0.1:<port>, no browser Origin, body <= 1 MB.

import crypto from "node:crypto";
import http from "node:http";
import { AddressInfo } from "node:net";
import {
  BODY_MAX, BRIDGE_HEADERS_TIMEOUT_MS, BRIDGE_KEEP_ALIVE_MS, BRIDGE_ROUTES, DEFAULT_PICK_PROMPT, PICK_PROMPT_MAX,
  TOKEN_BYTES,
} from "../constants/bridge";
import { HTTP_STATUS, JSON_CONTENT_TYPE } from "../constants/http";
import { BRIDGE_ERRORS } from "../constants/messages";
import { LOOPBACK_HOST } from "../constants/net";
import { HttpError } from "./http-error";
import { renderPdf } from "./pdf-render";
import { parsePdfRequest } from "./pdf-request";

export interface Bridge {
  url: string;
  token: string;
  close(): void;
}

export type PickFn = (prompt: string) => Promise<string | null>;

function send(res: http.ServerResponse, status: number, body: unknown, extra: Record<string, string> = {}): void {
  const data = Buffer.from(JSON.stringify(body));
  if (status >= HTTP_STATUS.BAD_REQUEST) res.shouldKeepAlive = false;
  res.writeHead(status, { "Content-Type": JSON_CONTENT_TYPE, "Content-Length": data.length,
    "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extra });
  res.end(data);
}

const detail = (res: http.ServerResponse, status: number, message: string, extra?: Record<string, string>) =>
  send(res, status, { detail: message }, extra);

function readBody(req: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const tooLarge = () => new HttpError(HTTP_STATUS.TOO_LARGE, BRIDGE_ERRORS.tooLarge);
    const declared = Number(req.headers["content-length"] ?? 0);
    if (declared > BODY_MAX) return reject(tooLarge());
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > BODY_MAX) {
        chunks.length = 0;
        reject(tooLarge()); // the rest is read and dropped
      } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

export function startBridge(pick: PickFn): Promise<Bridge> {
  const token = crypto.randomBytes(TOKEN_BYTES).toString("hex");
  const expected = Buffer.from(`Bearer ${token}`);
  let port = 0;
  let picking = false;

  const authorized = (h: string | undefined) => {
    const got = Buffer.from(h ?? "");
    return got.length === expected.length && crypto.timingSafeEqual(got, expected);
  };

  const handle = async (req: http.IncomingMessage, res: http.ServerResponse) => {
    const S = HTTP_STATUS, E = BRIDGE_ERRORS;
    if (req.headers.host !== `${LOOPBACK_HOST}:${port}`) return detail(res, S.FORBIDDEN, E.badHost);
    if (req.method !== "POST") return detail(res, S.METHOD_NOT_ALLOWED, E.methodNotAllowed, { Allow: "POST" });
    if (!authorized(req.headers.authorization)) return detail(res, S.UNAUTHORIZED, E.unauthorized);
    if (req.headers.origin !== undefined) return detail(res, S.FORBIDDEN, E.browserRefused);
    const ct = (req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
    if (ct && ct !== JSON_CONTENT_TYPE) return detail(res, S.UNSUPPORTED_MEDIA_TYPE, E.contentType);
    const path = (req.url ?? "").split("?")[0];
    if (path !== BRIDGE_ROUTES.pick && path !== BRIDGE_ROUTES.pdf) return detail(res, S.NOT_FOUND, E.notFound);
    let body: Record<string, unknown>;
    try {
      const parsed = JSON.parse((await readBody(req)).toString("utf8"));
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new HttpError(S.BAD_REQUEST, E.badJson);
      body = parsed;
    } catch (e) {
      if (e instanceof HttpError) return detail(res, e.status, e.message);
      return detail(res, S.BAD_REQUEST, E.badJson);
    }
    if (path === BRIDGE_ROUTES.pick) {
      if (picking) return detail(res, S.CONFLICT, E.pickBusy);
      const prompt = typeof body.prompt === "string" ? body.prompt.slice(0, PICK_PROMPT_MAX) : DEFAULT_PICK_PROMPT;
      picking = true;
      try {
        return send(res, S.OK, { path: await pick(prompt) });
      } finally {
        picking = false;
      }
    }
    return send(res, S.OK, await renderPdf(parsePdfRequest(body)));
  };

  const server = http.createServer({ requestTimeout: 0, headersTimeout: BRIDGE_HEADERS_TIMEOUT_MS }, (req, res) => {
    handle(req, res).catch((e) => {
      if (res.headersSent) return res.destroy();
      if (e instanceof HttpError) return detail(res, e.status, e.message);
      console.error("bridge: request failed", e);
      detail(res, HTTP_STATUS.SERVER_ERROR, BRIDGE_ERRORS.internal);
    });
  });
  server.keepAliveTimeout = BRIDGE_KEEP_ALIVE_MS;
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, LOOPBACK_HOST, () => {
      port = (server.address() as AddressInfo).port;
      resolve({ url: `http://${LOOPBACK_HOST}:${port}`, token, close: () => server.close() });
    });
  });
}
