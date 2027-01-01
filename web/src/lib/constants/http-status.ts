// HTTP statuses the client tells apart. No imports: shared by tested lib modules.

export const HTTP = {
  /** no response at all (network error, server down): ApiError's status */
  NO_RESPONSE: 0,
  BAD_REQUEST: 400,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  TOO_LARGE: 413,
  SERVER_ERROR: 500,
} as const;
