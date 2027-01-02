// Page geometry of the print page (/print, the PDF export). No imports: unit-tested modules import it
// by relative path.

/** Paper sizes in mm, portrait. */
export const PAPER = { a4: [210, 297], letter: [215.9, 279.4] } as const satisfies Record<string, readonly [number, number]>;
export type PaperKey = keyof typeof PAPER;
/** Page margins in mm. They match MARGINS in server/deltadeck/pdf/job.py. */
export const MARGIN = { top: 18, bottom: 16, left: 16, right: 16 };

/** CSS px per inch, and mm per inch. */
const CSS_PX_PER_INCH = 96;
const MM_PER_INCH = 25.4;
/** CSS px per mm. */
export const MM = CSS_PX_PER_INCH / MM_PER_INCH;
