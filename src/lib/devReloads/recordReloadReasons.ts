/**
 * Development only. Next's dev server can reload a page without saying why, which once left two tabs
 * reloading each other for 18 minutes with nothing in the log to explain it. This listens to the
 * dev server's messages, remembers why a page is about to reload, and prints it once it has.
 * Next copies browser warnings to the terminal and to .next/dev/logs/next-development.log.
 */

const HMR_SOCKET_PATH = /\/_next\/(webpack-)?hmr/;
const SAVED_REASON_KEY = "dev-reload:reason";
const RELOAD_TIMES_KEY = "dev-reload:times";

// A reload follows its cause almost at once. Anything older is someone refreshing the page.
const REASON_IS_CURRENT_FOR_MS = 2_000;
const LOOP_WINDOW_MS = 10_000;
const RELOADS_IN_A_LOOP = 5;

interface DevServerMessage {
  type?: string;
  event?: string;
  data?: unknown;
  hmrVersion?: string;
  stackTrace?: string;
}

function parseMessage(messageText: unknown): DevServerMessage | null {
  if (typeof messageText !== "string") return null;
  try {
    const message: unknown = JSON.parse(messageText);
    return typeof message === "object" && message !== null ? message : null;
  } catch {
    return null;
  }
}

// This runs before the app starts, so an error here would stop the page from loading. Browsers can
// block storage; without it, reloads just go unexplained.
function readSaved(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Saving null removes what was saved. */
function save(key: string, text: string | null): void {
  try {
    if (text === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, text);
  } catch {
    // See readSaved.
  }
}

function readEarlierReloadTimes(): number[] {
  try {
    const savedTimes: unknown = JSON.parse(readSaved(RELOAD_TIMES_KEY) ?? "[]");
    return Array.isArray(savedTimes) ? savedTimes.filter((savedTime) => typeof savedTime === "number") : [];
  } catch {
    return [];
  }
}

/** Adds this reload to the ones from the last few seconds, and returns how many there are. */
function countRecentReloads(nowMs: number): number {
  const recentReloadTimes = [...readEarlierReloadTimes(), nowMs].filter((reloadedAt) => nowMs - reloadedAt < LOOP_WINDOW_MS);
  save(RELOAD_TIMES_KEY, JSON.stringify(recentReloadTimes));
  return recentReloadTimes.length;
}

/** What to print about the reload that led to this page, or null if it was an ordinary refresh. */
function describeLastReload(nowMs: number): string | null {
  const savedReason = readSaved(SAVED_REASON_KEY);
  const recentReloadCount = countRecentReloads(nowMs);
  const isLoop = recentReloadCount >= RELOADS_IN_A_LOOP;
  if (!savedReason && !isLoop) return null;

  const reason = savedReason ?? "no reason from the dev server, so app code or the browser reloaded it";
  const loopWarning = isLoop ? ` RELOAD LOOP: ${recentReloadCount} reloads in ${LOOP_WINDOW_MS / 1000} seconds.` : "";
  return `[dev reload] ${location.pathname}${location.search} reloaded: ${reason}.${loopWarning}`;
}

/** Returns a function that stops recording. */
export function recordReloadReasons({
  isReload,
  now = Date.now,
  // Looked up on each call, because Next replaces console.warn after this starts.
  warn = (warning) => console.warn(warning),
}: {
  /** Whether this page load is a reload, rather than a visit. */
  isReload: boolean;
  now?: () => number;
  warn?: (warning: string) => void;
}): () => void {
  let unreportedReload = isReload ? describeLastReload(now()) : null;
  save(SAVED_REASON_KEY, null);

  const pageVersion = (globalThis as { __nextHmrInitialVersion?: string }).__nextHmrInitialVersion;
  let serverVersion: string | undefined;
  let serverSessionId: unknown;
  let lastPageError: string | null = null;
  let latestReason: { text: string; notedAtMs: number } | null = null;

  // Next starts copying warnings to the terminal just before it connects to the dev server, so
  // anything printed earlier would only reach the browser's console.
  function reportLastReload(): void {
    if (unreportedReload) warn(unreportedReload);
    unreportedReload = null;
  }

  function noteReason(text: string): void {
    latestReason = { text, notedAtMs: now() };
  }

  function readMessageFromServer(message: DevServerMessage): void {
    if (message.type === "turbopack-connected") {
      const { sessionId, hmrVersion } = (message.data ?? {}) as { sessionId?: unknown; hmrVersion?: string };
      if (serverSessionId !== undefined && serverSessionId !== sessionId) noteReason("the dev server restarted");
      serverSessionId = sessionId;
      serverVersion = hmrVersion;
    }
    serverVersion = message.hmrVersion ?? serverVersion;

    if (message.type === "reloadPage") {
      const serverReason = typeof message.data === "string" ? message.data : "no reason given";
      noteReason(
        `the dev server asked for it: ${serverReason} (page version ${pageVersion ?? "unknown"}, server version ${serverVersion ?? "unknown"})`,
      );
    }
    // Next only reloads for this if the page had crashed; otherwise it updates in place.
    if (message.type === "serverComponentChanges" && lastPageError) {
      noteReason(`server code changed after the page crashed with "${lastPageError}"`);
    }
  }

  function readMessageToServer(message: DevServerMessage): void {
    if (message.event !== "client-full-reload") return;
    noteReason(`an update couldn't be applied: ${message.stackTrace ?? lastPageError ?? "the page had an error"}`);
  }

  const notePageError = ({ message }: ErrorEvent) => {
    lastPageError = message;
  };
  const noteRejection = ({ reason }: PromiseRejectionEvent) => {
    lastPageError = reason instanceof Error ? reason.message : String(reason);
  };
  const saveReason = () => {
    if (latestReason && now() - latestReason.notedAtMs < REASON_IS_CURRENT_FOR_MS) {
      save(SAVED_REASON_KEY, latestReason.text);
    }
  };

  const OriginalWebSocket = window.WebSocket;
  window.WebSocket = class extends OriginalWebSocket {
    private readonly isDevServerSocket: boolean;

    constructor(url: string | URL, protocols?: string | string[]) {
      super(url, protocols);
      this.isDevServerSocket = HMR_SOCKET_PATH.test(String(url));
      if (!this.isDevServerSocket) return;
      reportLastReload();
      this.addEventListener("message", (messageEvent) => {
        const message = parseMessage(messageEvent.data);
        if (message) readMessageFromServer(message);
      });
    }

    send(messageBody: Parameters<WebSocket["send"]>[0]): void {
      const message = this.isDevServerSocket ? parseMessage(messageBody) : null;
      if (message) readMessageToServer(message);
      super.send(messageBody);
    }
  };
  window.addEventListener("error", notePageError);
  window.addEventListener("unhandledrejection", noteRejection);
  window.addEventListener("pagehide", saveReason);

  return () => {
    window.WebSocket = OriginalWebSocket;
    window.removeEventListener("error", notePageError);
    window.removeEventListener("unhandledrejection", noteRejection);
    window.removeEventListener("pagehide", saveReason);
  };
}
