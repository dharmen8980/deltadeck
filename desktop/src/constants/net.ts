// Loopback networking: the viewer server, the bridge and the security origin all live here.

export const LOOPBACK_HOST = "127.0.0.1";
/** A saved viewer port is reused only inside this range. */
export const MIN_USER_PORT = 1024;
export const MAX_PORT = 65535;
