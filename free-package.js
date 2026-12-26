// Package the public V2 edition and read-only services without AI secrets.
import fs from "node:fs";
import path from "node:path";
const out = fs.mkdtempSync(path.resolve("free-site-"));
for (const f of [
  "package-lock.json",
  "requirements.txt",
  "gateway.py",
  "api/read.py",
  "engines.py",
  ".python-version",
  "src/main.tsx",
  "src/Desk.tsx",
  "src/Pan.tsx",
  "src/Trust.tsx",
  "src/Situation.tsx",
  "src/desk.css",
  "src/catalog.json",
  "src/gulf.json",
  "api/catalog.py",
  "src/brief.ts",
  "src/Atlas.tsx",
  "src/Reader.tsx",
  "src/Exchange.tsx",
  "src/research.css",
  "src/borders.json",
  "src/Local.tsx",
  "src/style.css",
  "src/regions.ts",
  "index.html",
  "library.js",
  "free-build.js",
  "vercel.free.json",
  "tsconfig.json",
  "feeds.json",
  "archive.json",
  "recovered.json",
]) {
  const dest = path.join(out, f.replace("vercel.free", "vercel"));
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(f, dest);
}
const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
pkg.scripts.prebuild = "node free-build.js";
pkg.scripts.build =
  "VITE_FREE_ONLY=1 tsc --noEmit && VITE_FREE_ONLY=1 vite build";
fs.writeFileSync(path.join(out, "package.json"), JSON.stringify(pkg));
console.log(out);
