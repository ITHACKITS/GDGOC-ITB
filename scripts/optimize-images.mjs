/**
 * Converts frontend/public/images/**.png to WebP (alpha kept) next to the source file and prints sizes.
 * Usage: node scripts/optimize-images.mjs [--delete-png]
 * Uses the `sharp` copy that ships with Next.js.
 */
import { createRequire } from "node:module";
import { readdirSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const sharp = require(path.resolve("node_modules/.pnpm/sharp@0.35.5_@types+node@24.19.2/node_modules/sharp"));
const ROOT = path.resolve("frontend/public/images");
const del = process.argv.includes("--delete-png");

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (/\.png$/i.test(e.name)) yield p;
  }
}

let before = 0;
let after = 0;
for (const png of walk(ROOT)) {
  const out = png.replace(/\.png$/i, ".webp");
  await sharp(png).webp({ quality: 88, alphaQuality: 100, effort: 5 }).toFile(out);
  const a = statSync(png).size;
  const b = statSync(out).size;
  before += a;
  after += b;
  console.log(path.relative(ROOT, png), a, "->", b);
  if (del) unlinkSync(png);
}
console.log(`total ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`);
