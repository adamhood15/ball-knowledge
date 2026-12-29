// Next runs this file in the browser before the page starts, and before it connects to the dev server.
import { recordReloadReasons } from "@/lib/devReloads/recordReloadReasons";

if (process.env.NODE_ENV === "development") {
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  recordReloadReasons({ isReload: navigation?.type === "reload" });
}
