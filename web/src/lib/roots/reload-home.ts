/** Full page load of "/": resets tree, SSE, edit token and route state for the new folder. */
export function reloadHome() {
  // A client-side navigation would keep the old folder's state alive.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/");
}
