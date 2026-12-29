"use client";

import { useCallback, useSyncExternalStore } from "react";

const STORAGE_KEY_PREFIX = "dismissed-notice:";

// Closed notices the browser wouldn't save, remembered until the page is reloaded.
const unsavedDismissedNoticeIds = new Set<string>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function isDismissed(noticeId: string): boolean {
  if (unsavedDismissedNoticeIds.has(noticeId)) return true;
  try {
    return sessionStorage.getItem(STORAGE_KEY_PREFIX + noticeId) !== null;
  } catch {
    return false;
  }
}

/**
 * Whether to show a notice the user can close. It stays closed until the browser tab is closed.
 * Hidden in the server's HTML, which can't know, so a closed notice never flashes on load.
 */
export function useDismissibleNotice(noticeId: string): { isShown: boolean; dismiss: () => void } {
  const isShown = !useSyncExternalStore(
    subscribe,
    () => isDismissed(noticeId),
    () => true,
  );
  const dismiss = useCallback(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY_PREFIX + noticeId, "true");
    } catch {
      unsavedDismissedNoticeIds.add(noticeId);
    }
    listeners.forEach((listener) => listener());
  }, [noticeId]);
  return { isShown, dismiss };
}
