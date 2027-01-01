// Code outline: limits and timings (index, worker-client, main-thread, common, cache).
// Imports only byte units (and a type): unit-tested modules and the outline worker import it by relative path.

import { MIB } from "../constants/units.ts";
import type { SymbolKind } from "./common.ts";

/** Files larger than this get no outline. */
export const OUTLINE_MAX_BYTES = 2 * MIB;
/** CPU time budget of one outline (prepare + parse + extraction), in ms. */
export const OUTLINE_BUDGET_MS = 1500;
/** The main-thread fallback waits for idle periods of at most this long. */
export const OUTLINE_IDLE_TIMEOUT_MS = 500;
/** The most one uninterrupted step (a scanner, the SCSS / LESS preprocessing, an extraction) may take. */
export const MAIN_THREAD_STEP_MS = 100;
/** A cooperative parse works in slices of about this long. */
export const PARSE_SLICE_MS = 10;
/** The budget checks the clock every 1024 ticks (`(n & mask) === 0`). */
export const BUDGET_TICK_MASK = 1023;
/** Longer symbol names are cut (with an ellipsis). */
export const SYMBOL_NAME_MAX = 120;
/** Outlines kept in memory (a few recent files). */
export const OUTLINE_CACHE_MAX = 24;

/** The outline's short badge per symbol kind. */
export const SYMBOL_KIND_BADGE: Record<SymbolKind, string> = {
  package: "pkg",
  namespace: "ns",
  module: "mod",
  class: "cls",
  interface: "ifc",
  struct: "st",
  record: "rec",
  enum: "enum",
  annotation: "@",
  type: "type",
  function: "fn",
  method: "m",
  constructor: "new",
  getter: "get",
  setter: "set",
  property: "prop",
  field: "fld",
  variable: "var",
  test: "test",
  suite: "desc",
  selector: "{}",
  media: "@m",
  supports: "@s",
  container: "@c",
  keyframes: "@k",
  "font-face": "@f",
  layer: "@l",
  "at-rule": "@",
  heading: "h",
  landmark: "<>",
  element: "#",
  script: "js",
  style: "css",
  section: "§",
};
