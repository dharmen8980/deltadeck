import { MIB } from "../constants/units.ts";

/** The editor's size limit when the server does not say (config.edit_max_bytes). */
export const EDIT_MAX_BYTES = 2 * MIB;
/** the longest file or folder name, in UTF-8 bytes (the server's limit) */
export const MAX_NAME_BYTES = 255;
/** audit entries asked for when the caller does not say */
export const AUDIT_DEFAULT_LIMIT = 50;
/** "<stem> copy <n><ext>" stops before this n */
export const MAX_DUPLICATE_TRIES = 100;
/** the preview and JSON check follow the editor after this pause in typing */
export const LIVE_TEXT_DEBOUNCE_MS = 300;
/** a disk read that matches one of our own saves is read once more after this delay */
export const DISK_RECHECK_MS = 250;
/** a move we started is ignored by the live "file was moved" toast this long */
export const OWN_MOVE_TTL_MS = 10_000;
/** audit entries shown in the Trash sheet's Activity tab */
export const TRASH_AUDIT_LIMIT = 100;
