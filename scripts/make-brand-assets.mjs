// Builds the PNG brand files from the vector sources in public/brand:
//   logo.svg -> logo.png (280x80, for emails and anything that can't show SVG)
//   icon.svg -> favicon.png (64x64) and apple-icon.png (180x180)
//   og.png   -> the logo chip on the link-preview image is redrawn from logo.svg
// Run: node scripts/make-brand-assets.mjs
import sharp from "sharp";
import { readFile, writeFile } from "node:fs/promises";

const dir = "public/brand";
const logo = await readFile(`${dir}/logo.svg`);
const icon = await readFile(`${dir}/icon.svg`);

await sharp(logo, { density: 300 }).resize(280, 80).png({ compressionLevel: 9 }).toFile(`${dir}/logo.png`);
await sharp(icon, { density: 300 }).resize(64, 64).png({ compressionLevel: 9 }).toFile(`${dir}/favicon.png`);
await sharp(icon, { density: 600 }).resize(180, 180, { fit: "contain", background: "#ffffff" }).flatten({ background: "#ffffff" }).png({ compressionLevel: 9 }).toFile(`${dir}/apple-icon.png`);

// Link preview: white chip at (80,80)-(600,270); paint it white again and place the new logo inside.
const chipLogo = await sharp(logo, { density: 600 }).resize(392, 112).png().toBuffer();
const white = await sharp({ create: { width: 480, height: 160, channels: 4, background: "#ffffff" } }).png().toBuffer();
const og = await sharp(`${dir}/og.png`).composite([{ input: white, left: 100, top: 95 }, { input: chipLogo, left: 120, top: 119 }]).png({ compressionLevel: 9 }).toBuffer();
await writeFile(`${dir}/og.png`, og);
console.log("brand assets written");
