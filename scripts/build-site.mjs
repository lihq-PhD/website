import { createHash } from "node:crypto";
import { cp, lstat, mkdtemp, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCatalog } from "./build-enso-catalog.mjs";

const root = await realpath(fileURLToPath(new URL("../", import.meta.url)));
const output = join(root, "dist");
const staging = await mkdtemp(join(root, ".site-build-"));
const assetReference = /\b(href|src)="(\.\.?\/)(assets\/(?:[\w-]+\/)*[\w.-]+\.(?:css|js))(?:\?[^"]*)?"/g;
const versionedAssets = new Map();

try {
  await cp(join(root, "public"), staging, { recursive: true });
  await buildCatalog(join(staging, "data", "enso"));

  for (const page of ["index.html", "enso-forecast.html", "en/index.html", "en/enso-forecast.html"]) {
    const pagePath = join(staging, page);
    const html = await readFile(pagePath, "utf8");
    for (const [, , , asset] of html.matchAll(assetReference)) {
      if (versionedAssets.has(asset)) continue;
      const contents = await readFile(join(staging, asset));
      const hash = createHash("sha256").update(contents).digest("hex").slice(0, 16);
      const extension = extname(asset);
      const versioned = `${asset.slice(0, -extension.length)}.${hash}${extension}`;
      await writeFile(join(staging, versioned), contents);
      versionedAssets.set(asset, versioned);
    }
    await writeFile(pagePath, html.replace(assetReference, (_, attribute, prefix, asset) =>
      `${attribute}="${prefix}${versionedAssets.get(asset)}"`), "utf8");
  }

  const existingOutput = await lstat(output).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (existingOutput) {
    if (!existingOutput.isDirectory() || await realpath(output) !== output) {
      throw new Error("dist must be a directory inside the repository");
    }
    await rm(output, { recursive: true });
  }
  await rename(staging, output);
} finally {
  await rm(staging, { recursive: true, force: true });
}
