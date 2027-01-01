// A free loopback port for the viewer server.

import net from "node:net";
import { LOOPBACK_HOST } from "../constants/net";

/** Free a loopback port: `preferred` if it can be bound, else an OS-assigned one. */
export async function freePort(preferred: number | null): Promise<number> {
  const tryPort = (p: number) => new Promise<number | null>((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(null));
    s.listen({ port: p, host: LOOPBACK_HOST, exclusive: true }, () => {
      const got = (s.address() as net.AddressInfo).port;
      s.close(() => resolve(got));
    });
  });
  if (preferred) {
    const p = await tryPort(preferred);
    if (p) return p;
  }
  const p = await tryPort(0);
  if (!p) throw new Error(`no free port on ${LOOPBACK_HOST}`);
  return p;
}
