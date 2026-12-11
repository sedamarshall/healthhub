// One-time: give the existing hero slides (Admin → Home Page Control) their lifestyle background photos.
// Matches slides by the page they link to and only fills slides that have no photo yet, so it is safe to re-run
// and never overwrites a photo set in admin. Photos live in public/hero/ (free under the Unsplash License:
// Ninthgrid, Ambruaz, Kaeme, Hush Naidoo Jade Photography).
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const PHOTOS = {
  "/search": "/hero/medicines.webp",
  "/c/multi-vitamins": "/hero/vitamins.webp",
  "/c/skin-care": "/hero/skincare.webp",
  "/c/medical-diagnostic": "/hero/devices.webp",
};

const slides = await prisma.homeBlock.findMany({ where: { type: "hero", photo: null } });
let set = 0;
for (const s of slides) {
  const photo = PHOTOS[s.href];
  if (!photo) continue;
  await prisma.homeBlock.update({ where: { id: s.id }, data: { photo } });
  console.log(`  ${s.name || s.title}: ${photo}`);
  set++;
}
console.log(`Set ${set} hero photo(s). Save any slide in Admin → Home Page Control (or wait 5 minutes) to see them.`);
await prisma.$disconnect();
