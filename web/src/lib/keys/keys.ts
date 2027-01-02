// Keyboard basics shared by the shortcut modules (keys/app-keys.ts, find/keys.ts) and components.

export interface KeyLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  /** the physical key ("KeyF"), for layouts whose F key types another letter */
  code?: string;
}

/** macOS (and iPadOS): Cmd is the shortcut modifier; elsewhere Ctrl. */
export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  const p = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? "";
  return /mac|iphone|ipad|ipod/i.test(p);
}

/** true when a key press goes to a text field (single-key shortcuts must ignore it). */
export function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

/** A dialog or menu is open: the app's shortcuts and menu commands leave it alone. */
export function modalOpen(): boolean {
  return !!document.querySelector("[role=dialog][data-state=open],[role=alertdialog][data-state=open],[role=menu][data-state=open]");
}
