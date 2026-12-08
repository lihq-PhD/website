import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export async function buildCatalog(directory) {
  const output = join(directory, "catalog.json");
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
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await buildCatalog(fileURLToPath(new URL("../public/data/enso/", import.meta.url)));
}
