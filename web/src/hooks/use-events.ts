"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, HidingState } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/routes";
import { SSE_EVENTS } from "@/lib/constants/events";
import type { SeenEvent } from "@/lib/changes/seen-types";

/** Reconnect backoff after the browser gives up: base × 2^attempts, capped. */
const SSE_RETRY_BASE_MS = 1000;
const SSE_RETRY_MAX_MS = 30_000;

export type EventsStatus = "connecting" | "open" | "reconnecting";

/**
 * Single EventSource on /api/events. Calls `onChange` for each `change` event
 * and `onReconnect` whenever the stream comes back after a drop (so the caller
 * can resync anything it may have missed). Reconnects with backoff when the
 * browser gives up on its own retry; `onClosed` runs each time it gives up (e.g. the
 * server answered 409 "no folder selected"), so the caller can re-check the config.
 * `onSeen` gets the `seen` events (changes history written by any tab or browser).
 * `onHiding` gets the `hiding` events (the folder's hidden-file settings changed, by any tab; `client`
 * names it). A `change` with hidden_changed means the hidden items changed (any cause).
 */
export function useEvents(
  onChange: (ev: ChangeEvent) => void,
  onReconnect?: () => void,
  onClosed?: () => void,
  onSeen?: (ev: SeenEvent) => void,
  onHiding?: (state: HidingState) => void,
): EventsStatus {
  const [status, setStatus] = useState<EventsStatus>("connecting");
  const changeRef = useRef(onChange);
  const reconnectRef = useRef(onReconnect);
  const closedRef = useRef(onClosed);
  const seenRef = useRef(onSeen);
  const hidingRef = useRef(onHiding);
  useEffect(() => {
    changeRef.current = onChange;
    reconnectRef.current = onReconnect;
    closedRef.current = onClosed;
    seenRef.current = onSeen;
    hidingRef.current = onHiding;
  });

  useEffect(() => {
    let es: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;
    let hadConnection = false;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      es = new EventSource(API_ROUTES.events);
      es.addEventListener("open", () => {
        attempts = 0;
        setStatus("open");
        if (hadConnection) reconnectRef.current?.();
        hadConnection = true;
      });
      es.addEventListener(SSE_EVENTS.change, (msg) => {
        try {
          const data = JSON.parse((msg as MessageEvent<string>).data) as ChangeEvent;
          changeRef.current({
            version: data.version,
            added: data.added ?? [],
            modified: data.modified ?? [],
            deleted: data.deleted ?? [],
            renames: data.renames ?? [],
            dirs_changed: Boolean(data.dirs_changed),
            hidden_changed: Boolean(data.hidden_changed),
          });
        } catch {
          /* ignore malformed event */
        }
      });
      es.addEventListener(SSE_EVENTS.seen, (msg) => {
        try {
          const data = JSON.parse((msg as MessageEvent<string>).data) as SeenEvent;
          if (Array.isArray(data.paths)) seenRef.current?.({ paths: data.paths, client: data.client ?? null, cleared: data.cleared === true });
        } catch {
          /* ignore malformed event */
        }
      });
      es.addEventListener(SSE_EVENTS.hiding, (msg) => {
        try {
          const data = JSON.parse((msg as MessageEvent<string>).data) as HidingState;
          if (data && typeof data.root === "string" && Array.isArray(data.rules) && Array.isArray(data.hide)) {
            hidingRef.current?.(data);
          }
        } catch {
          /* ignore malformed event */
        }
      });
      es.addEventListener("error", () => {
        setStatus("reconnecting");
        if (es && es.readyState === EventSource.CLOSED) {
          es.close();
          es = null;
          const delay = Math.min(SSE_RETRY_MAX_MS, SSE_RETRY_BASE_MS * 2 ** attempts);
          attempts++;
          retryTimer = setTimeout(connect, delay);
          closedRef.current?.();
        }
      });
    };

    connect();
    return () => {
      disposed = true;
      if (retryTimer) clearTimeout(retryTimer);
      es?.close();
    };
  }, []);

  return status;
}
