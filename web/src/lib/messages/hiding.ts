// User-facing copy of the hiding feature (the Hide menu item and the Hidden files dialog). Relative
// imports only: used by tested lib modules.

import { HIDDEN_CHILDREN_CAP, HIDDEN_LIST_CAP } from "../hiding/constants.ts";

export const HIDING_MESSAGES = {
  /** a failed hide, show, pattern or group change (toast title) */
  changeFailed: "Could not change the hidden files",
  empty: "Empty",
  /** the hint on a protected row or child */
  protectedHint: "Protected",
  childrenTruncated: `Only the first ${HIDDEN_CHILDREN_CAP} are listed`,
  listTruncated: `Only the first ${HIDDEN_LIST_CAP} items are listed.`,
  nothingHidden: "Nothing is hidden in this folder.",
} as const;
