import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { recordReloadReasons } from "@/lib/devReloads/recordReloadReasons";

const HMR_URL = "ws://localhost:3000/_next/hmr?id=abc";

class FakeWebSocket extends EventTarget {
  sentMessages: string[] = [];
  constructor(readonly url: string | URL) {
    super();
  }
  send(message: string) {
    this.sentMessages.push(message);
  }
  receive(message: unknown) {
    const text = typeof message === "string" ? message : JSON.stringify(message);
    this.dispatchEvent(new MessageEvent("message", { data: text }));
  }
}

let nowMs = 1_000_000;
let stopRecording: () => void = () => {};
const warn = vi.fn();

/** Starts the recorder the way a freshly loaded page does. */
function loadPage({ isReload = true, hmrVersion = "4" }: { isReload?: boolean; hmrVersion?: string } = {}) {
  stopRecording();
  vi.stubGlobal("WebSocket", FakeWebSocket);
  vi.stubGlobal("__nextHmrInitialVersion", hmrVersion);
  stopRecording = recordReloadReasons({ isReload, now: () => nowMs, warn });
}

function openSocket(url = HMR_URL) {
  return new WebSocket(url) as unknown as FakeWebSocket;
}

/** Reloads the page and lets it connect to the dev server, which is when a report is printed. */
function reloadPage() {
  leavePage();
  loadPage();
  openSocket();
}

function leavePage() {
  window.dispatchEvent(new Event("pagehide"));
}

describe("recordReloadReasons", () => {
  beforeEach(() => {
    sessionStorage.clear();
    warn.mockClear();
    nowMs = 1_000_000;
    window.history.replaceState(null, "", "/leagues/1/players?position=QB");
  });
  afterEach(() => {
    stopRecording();
    stopRecording = () => {};
    vi.unstubAllGlobals();
  });

  it("reports the dev server's own reason, with both version numbers, after the reload", () => {
    loadPage({ isReload: false, hmrVersion: "4" });
    const socket = openSocket();
    socket.receive({ type: "turbopack-connected", data: { sessionId: 1, hmrVersion: "5" } });
    socket.receive({ type: "reloadPage", data: "HMR hash mismatch" });
    expect(warn).not.toHaveBeenCalled();
    reloadPage();

    expect(warn).toHaveBeenCalledTimes(1);
    const warning = warn.mock.calls[0][0];
    expect(warning).toContain("[dev reload] /leagues/1/players?position=QB");
    expect(warning).toContain("HMR hash mismatch");
    expect(warning).toContain("page version 4, server version 5");
  });

  it("waits for the dev server connection, because Next doesn't copy earlier warnings to the terminal", () => {
    loadPage({ isReload: false });
    openSocket().receive({ type: "reloadPage", data: "HMR hash mismatch" });
    leavePage();

    loadPage();
    expect(warn).not.toHaveBeenCalled();
    openSocket();
    openSocket();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("names the error when the page reloads because it had crashed", () => {
    loadPage({ isReload: false });
    const socket = openSocket() as FakeWebSocket;
    window.dispatchEvent(new ErrorEvent("error", { message: "Merge conflict marker encountered" }));
    socket.send(JSON.stringify({ event: "client-full-reload", hadRuntimeError: true }));
    reloadPage();

    expect(warn.mock.calls[0][0]).toContain("Merge conflict marker encountered");
    expect(socket.sentMessages).toHaveLength(1);
  });

  it("reports a reload caused by a server code change on a page that had crashed", () => {
    loadPage({ isReload: false });
    const socket = openSocket();
    window.dispatchEvent(new ErrorEvent("error", { message: "Boom" }));
    socket.receive({ type: "serverComponentChanges", hmrVersion: "6" });
    reloadPage();

    expect(warn.mock.calls[0][0]).toMatch(/server code changed.*Boom/);
  });

  it("reports a restarted dev server", () => {
    loadPage({ isReload: false });
    openSocket().receive({ type: "turbopack-connected", data: { sessionId: 1, hmrVersion: "0" } });
    openSocket().receive({ type: "turbopack-connected", data: { sessionId: 2, hmrVersion: "0" } });
    reloadPage();

    expect(warn.mock.calls[0][0]).toContain("dev server restarted");
  });

  it("says nothing about one ordinary refresh, even after a harmless update", () => {
    loadPage({ isReload: false });
    openSocket().receive({ type: "serverComponentChanges", hmrVersion: "5" });
    reloadPage();

    expect(warn).not.toHaveBeenCalled();
  });

  it("doesn't blame an old message for a refresh much later", () => {
    loadPage({ isReload: false });
    openSocket().receive({ type: "reloadPage", data: "HMR hash mismatch" });
    nowMs += 60_000;
    reloadPage();

    expect(warn).not.toHaveBeenCalled();
  });

  it("calls out a loop, even when the dev server gave no reason", () => {
    loadPage({ isReload: false });
    for (let reloadCount = 0; reloadCount < 5; reloadCount++) {
      nowMs += 600;
      reloadPage();
    }

    const lastWarning = warn.mock.calls.at(-1)?.[0];
    expect(lastWarning).toContain("RELOAD LOOP: 5 reloads in 10 seconds");
    expect(lastWarning).toContain("no reason from the dev server");
  });

  it("doesn't count reloads that are far apart as a loop", () => {
    loadPage({ isReload: false });
    for (let reloadCount = 0; reloadCount < 8; reloadCount++) {
      nowMs += 11_000;
      reloadPage();
    }

    expect(warn).not.toHaveBeenCalled();
  });

  it("never stops the page from loading when the browser blocks storage", () => {
    const blockStorage = () => {
      throw new DOMException("Access is denied", "SecurityError");
    };
    vi.stubGlobal("sessionStorage", { getItem: blockStorage, setItem: blockStorage, removeItem: blockStorage });

    expect(() => loadPage()).not.toThrow();
    openSocket().receive({ type: "reloadPage", data: "HMR hash mismatch" });
    expect(() => reloadPage()).not.toThrow();
  });

  it.each(["garbage", "{}", "null", '["yesterday"]'])("still reports the reason when the saved times are %s", (savedTimes) => {
    loadPage({ isReload: false });
    openSocket().receive({ type: "reloadPage", data: "HMR hash mismatch" });
    sessionStorage.setItem("dev-reload:times", savedTimes);
    reloadPage();

    expect(warn.mock.calls[0][0]).toContain("HMR hash mismatch");
    expect(sessionStorage.getItem("dev-reload:times")).toBe(JSON.stringify([nowMs]));
  });

  it("ignores other sockets and messages it can't read", () => {
    loadPage({ isReload: false });
    openSocket("wss://example.com/chat").receive({ type: "reloadPage", data: "not ours" });
    openSocket().receive("not json");
    reloadPage();

    expect(warn).not.toHaveBeenCalled();
  });
});
