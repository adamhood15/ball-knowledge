import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Regression guard: a Windows-1252 byte slipped into three source files (an em dash written by a
// tool that didn't save as UTF-8). Vitest tolerated it, but Next.js's Turbopack build refuses to
// parse non-UTF-8 source ("invalid utf-8 sequence"), so the suite stayed green while the build
// broke. Checking every source file here catches that before the build does.

const SOURCE_ROOT_DIRECTORY = path.resolve(__dirname);
const SOURCE_FILE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs", ".css", ".json"]);

function listSourceFilePaths(directoryPath: string): string[] {
  return readdirSync(directoryPath, { withFileTypes: true }).flatMap((directoryEntry) => {
    const entryPath = path.join(directoryPath, directoryEntry.name);
    if (directoryEntry.isDirectory()) return listSourceFilePaths(entryPath);
    return SOURCE_FILE_EXTENSIONS.has(path.extname(directoryEntry.name)) ? [entryPath] : [];
  });
}

function isValidUtf8(fileBytes: Buffer): boolean {
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(fileBytes);
    return true;
  } catch {
    return false;
  }
}

describe("source file encoding", () => {
  it("keeps every source file valid UTF-8, since the production build can't parse anything else", () => {
    const nonUtf8SourceFilePaths = listSourceFilePaths(SOURCE_ROOT_DIRECTORY)
      .filter((sourceFilePath) => !isValidUtf8(readFileSync(sourceFilePath)))
      .map((sourceFilePath) => path.relative(SOURCE_ROOT_DIRECTORY, sourceFilePath));

    expect(nonUtf8SourceFilePaths).toEqual([]);
  });
});
