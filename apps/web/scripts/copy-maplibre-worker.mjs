// Copia el Web Worker de MapLibre a public/vendor/.
// MapLibre ubica su worker relativo a su propio archivo (import.meta.url); al empaquetarlo
// Next/Turbopack ese archivo ya no está al lado, así que lo servimos como estático y lo
// declaramos con setWorkerUrl() en el proveedor. Corre antes de `dev` y `build`.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve("maplibre-gl/package.json"));
const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "vendor");
mkdirSync(outDir, { recursive: true });
copyFileSync(join(pkgDir, "dist", "maplibre-gl-worker.mjs"), join(outDir, "maplibre-gl-worker.mjs"));
console.log("✓ maplibre-gl-worker.mjs → public/vendor/");
