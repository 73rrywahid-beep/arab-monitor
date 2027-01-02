import fs from "node:fs";
const read = (f) => JSON.parse(fs.readFileSync(f + ".json", "utf8"));
const s = read("store"),
  items = Object.values({
    ...read("recovered"),
    ...s.items,
    ...s.enriched,
  }).sort((a, b) => b.ts.localeCompare(a.ts));
fs.mkdirSync("public", { recursive: true });
fs.writeFileSync(
  "public/library.json",
  JSON.stringify({
    items,
    feeds: read("feeds"),
    archive: [...(s.archive || []), ...read("archive")],
    updated: JSON.parse(fs.readFileSync("data.js", "utf8").slice(12, -1))
      .updated,
  }),
);
