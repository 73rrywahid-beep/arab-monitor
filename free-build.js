import fs from "node:fs";
import { createHash } from "node:crypto";
const pinned = "833a44abd2a12d09b4fe0d27cf4c2848474a9946";
for (const [file, sha] of Object.entries({
  "store.json":
    "97c504055cc856d9e05b626d4abf76a1e9b9f7e2eb815ab602a94471d1d5ec3e",
  "data.js": "a5b07f2e05244944d21c5ab02811f582391f9fa287bbd6742b6fd980bee3a3f6",
})) {
  if (fs.existsSync(file)) continue;
  const r = await fetch(
    "https://raw.githubusercontent.com/73rrywahid-beep/arab-monitor/" +
      pinned +
      "/" +
      file,
  );
  const data = Buffer.from(await r.arrayBuffer());
  if (!r.ok || createHash("sha256").update(data).digest("hex") !== sha)
    throw Error("Archive check failed " + file);
  fs.writeFileSync(file, data);
}
await import("./library.js");
