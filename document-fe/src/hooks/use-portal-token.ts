"use client";

import * as React from "react";

/**
 * Portal magic-link tokens arrive as `?token=...` on the first hit from
 * the email. We copy the token into `sessionStorage` (scoped per request
 * UUID) and strip it from the URL so it does not leak into browser
 * history, analytics, or the Referer header on outbound assets (e.g.
 * presigned PUTs to R2).
 *
 * SessionStorage is chosen deliberately:
 *   - Survives full-page refreshes within the same tab.
 *   - Does not persist after the applicant closes the tab (per-session).
 *   - Never sent automatically with requests (we attach via `X-Portal-Token`).
 */

const storageKey = (uuid: string) => `smartdocs.portal.token:${uuid}`;
const CHANGE_EVENT = "smartdocs:portal-token-changed";

export type PortalTokenState =
  | { status: "loading"; token: null }
  | { status: "missing"; token: null }
  | { status: "ready"; token: string };

function readToken(uuid: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    // The URL is the source of truth on the very first hit — check it
    // before sessionStorage so the UI can render the authenticated view
    // immediately, before the effect that copies the token has run.
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get("token");
    if (urlToken && urlToken.length > 0) return urlToken;

    return window.sessionStorage.getItem(storageKey(uuid));
  } catch {
    return null;
  }
}

function subscribeToToken(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// Empty subscribe/snapshot pair for detecting "is mounted on the client".
// `useSyncExternalStore` gives us SSR-safe hydration without needing a
// `useState(false) + useEffect(() => setState(true))` pattern.
const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * Resolve the portal token for a given request.
 *
 * Flow:
 *   1. On first client render after hydration, if the URL carries
 *      `?token=...` we copy it to sessionStorage and strip the URL.
 *   2. A `useSyncExternalStore` tracks sessionStorage and surfaces the
 *      current token to consumers.
 */
export function usePortalToken(requestUuid: string): PortalTokenState {
  const isMounted = React.useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot,
  );

  const token = React.useSyncExternalStore(
    subscribeToToken,
    React.useCallback(() => readToken(requestUuid), [requestUuid]),
    () => null,
  );

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const urlToken = url.searchParams.get("token");
    if (!urlToken) return;

    try {
      window.sessionStorage.setItem(storageKey(requestUuid), urlToken);
    } catch {
      // sessionStorage unavailable (privacy mode): ignore.
    }
    url.searchParams.delete("token");
    window.history.replaceState({}, "", url.toString());
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, [requestUuid]);

  if (!isMounted) {
    return { status: "loading", token: null };
  }
  if (!token) {
    return { status: "missing", token: null };
  }
  return { status: "ready", token };
}

/** Read the current stored token synchronously (for mutations). */
export function readPortalToken(requestUuid: string): string | null {
  return readToken(requestUuid);
}

export function portalHeaders(token: string): Record<string, string> {
  return { "X-Portal-Token": token };
}
