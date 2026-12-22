// Launches Vitest from a working directory whose Windows drive letter is upper-case.
//
// Vitest on Windows breaks when started from a lower-case drive-letter cwd (`c:\...`, which is
// how VS Code launches its terminals and extensions): the runner module gets loaded twice under
// differently-cased paths, Node treats them as two separate modules, and every suite fails at its
// first `describe` with "Cannot read properties of undefined (reading 'config')". Reproduced on
// Vitest 4.1.10, 4.1.12, and 5.1.2 alike, so it's an upstream bug, not a version regression here.
// Fixing the casing inside vitest.config.ts is too late — Vitest's own modules are already loaded
// by then — so the cwd has to be canonical before Vitest's process starts. No-op on Linux/macOS.
import { spawnSync } from "node:child_process";
import path from "node:path";

const canonicalWorkingDirectory = process
  .cwd()
  .replace(/^[a-z](?=:)/, (driveLetter) => driveLetter.toUpperCase());
const vitestEntrypointPath = path.join(canonicalWorkingDirectory, "node_modules", "vitest", "vitest.mjs");

const vitestProcess = spawnSync(process.execPath, [vitestEntrypointPath, ...process.argv.slice(2)], {
  cwd: canonicalWorkingDirectory,
  stdio: "inherit",
});

process.exit(vitestProcess.status ?? 1);
