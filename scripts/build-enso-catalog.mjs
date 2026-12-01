import { readdir, readFile, writeFile } from "node:fs/promises";

const directory = new URL("../public/data/enso/", import.meta.url);
const output = new URL("catalog.json", directory);
const existing = JSON.parse(await readFile(output, "utf8"));
const entries = await readdir(directory, { withFileTypes: true });
const tables = entries.filter(entry => entry.isFile() && /^[\w.-]+\.(csv|xlsx)$/i.test(entry.name))
  .map(entry => entry.name).sort();
const filenames = new Set(tables);
const runs = new Map(Object.entries(existing.runs ?? {}).filter(([, filename]) => filenames.has(filename)));

for (const filename of tables) {
  const start = /^(\d{4}-(?:0[1-9]|1[0-2]))\.(?:csv|xlsx)$/i.exec(filename)?.[1];
  if (start && !runs.has(start)) runs.set(start, filename);
}

const observations = filenames.has(existing.observations) ? existing.observations
  : tables.find(filename => /^observations\.(csv|xlsx)$/i.test(filename)) ?? null;
const catalog = { observations, runs: Object.fromEntries([...runs].sort()) };
await writeFile(output, JSON.stringify(catalog, null, 2) + "\n", "utf8");
