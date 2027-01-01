// Time units. No imports: shared by tested lib modules.

export const MS_PER_SECOND = 1000;
export const SECONDS_PER_MINUTE = 60;
export const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
export const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;
/** the relative-age labels count a month as 30 days and a year as 365 */
export const SECONDS_PER_MONTH = 30 * SECONDS_PER_DAY;
export const SECONDS_PER_YEAR = 365 * SECONDS_PER_DAY;
/** An epoch number above this is in milliseconds, below it in seconds (1e12 ms is in 2001). */
export const EPOCH_MS_THRESHOLD = 1e12;
