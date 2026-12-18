import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";

/**
 * Just what a product card shows. (Loading whole product rows here used to pull every description's
 * HTML into each listing, the home-page cache and the client: 5-20x more data than needed.)
 */
export const cardSelect = {
  id: true,
  slug: true,
  name: true,
  brand: true,
  price: true,
  salePrice: true,
  saleStartsAt: true,
  saleEndsAt: true,
  stockQty: true,
  stockStatus: true,
  status: true,
  rxClass: true,
  featured: true,
  ratingAvg: true,
  ratingCount: true,
  images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
  categories: { take: 1, orderBy: { categoryId: "desc" }, select: { category: { select: { name: true, slug: true } } } },
} satisfies Prisma.ProductSelect;

export type CardProduct = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export const visible: Prisma.ProductWhereInput = { status: "active" };

/** Categories kept off the home page at the client's request (still sold in their categories and in search). */
export const HOME_HIDDEN_CATEGORIES = ["sexual-health-and-wellness", "condoms", "pregnancy", "hiv"];
/** HIV test kits are also filed under general diagnostics, so they are matched by name too. */
export const HOME_HIDDEN_NAMES = ["HIV"];
export const homeVisible: Prisma.ProductWhereInput = {
  ...visible,
  NOT: { OR: [{ categories: { some: { category: { slug: { in: HOME_HIDDEN_CATEGORIES } } } } }, ...HOME_HIDDEN_NAMES.map((n) => ({ name: { contains: n } }))] },
};

/** Cache tags: admin saves call revalidateTag() with these so the shop updates immediately. */
export const TAGS = { catalog: "catalog", settings: "settings" } as const;

export const getNav = cache(
  unstable_cache(
    async () =>
      prisma.category.findMany({
        where: { parentId: null, isActive: true },
        orderBy: { position: "asc" },
        include: { children: { where: { isActive: true }, orderBy: { position: "asc" } } },
      }),
    ["nav"],
    { tags: [TAGS.catalog], revalidate: 3600 },
  ),
);

/** unstable_cache stores JSON, so Date fields come back as strings; turn them back into Dates. */
export function reviveProducts<T extends { saleStartsAt: Date | string | null; saleEndsAt: Date | string | null }>(list: T[]): T[] {
  const d = (v: Date | string | null) => (v === null ? null : v instanceof Date ? v : new Date(v));
  return list.map((p) => ({ ...p, saleStartsAt: d(p.saleStartsAt), saleEndsAt: d(p.saleEndsAt) }));
}

/**
 * Product search filter. Every word must match the name, brand or SKU (or the old OpenCart code).
 * Single letters are ignored when there are longer words ("vitamin c" filters on "vitamin"; ranking then
 * puts "Vitamin C" names first). With { categories: true } a word may also match a category name: used
 * only as a fallback when nothing matches by name, because it is very broad ("vitamin" = 1,200+ products).
 */
export function searchWhere(q: string, opts: { categories?: boolean } = {}): Prisma.ProductWhereInput {
  // Words of 2+ characters only: a single letter would match almost every product (a full-table scan
  // for nothing useful), so a query of only single letters matches nothing.
  const terms = q.trim().split(/\s+/).filter((t) => t.length >= 2).slice(0, 6);
  if (!terms.length) return { id: -1 };
  return {
    ...visible,
    AND: terms.map((t) => ({
      OR: [
        { name: { contains: t } },
        { brand: { contains: t } },
        { sku: { contains: t } },
        { legacyCode: { equals: t } },
        ...(opts.categories ? [{ categories: { some: { category: { name: { contains: t } } } } }] : []),
      ],
    })),
  };
}

/** Relevance score for ranking search results (higher = better match). */
export function searchScore(p: { name: string; brand: string | null }, q: string): number {
  const name = p.name.toLowerCase();
  const query = q.trim().toLowerCase().replace(/\s+/g, " ");
  const words = query.split(" ").filter(Boolean);
  let score = 0;
  if (name === query) score += 200;
  if (name.startsWith(query)) score += 80;
  if (name.includes(query)) score += 60; // the whole phrase, e.g. "vitamin c"
  const nameWords = new Set(name.split(/[^a-z0-9]+/).filter(Boolean));
  for (const w of words) {
    if (nameWords.has(w)) score += 15; // whole word ("c" in "Vitamin C", not the c in "Cetaphil")
    else if (name.includes(w)) score += 5;
    if (p.brand?.toLowerCase().includes(w)) score += 8;
  }
  return score - name.length / 100; // shorter (more specific) names win ties
}


export const SORTS: Record<string, Prisma.ProductOrderByWithRelationInput[]> = {
  popular: [{ featured: "desc" }, { stockQty: "desc" }],
  newest: [{ createdAt: "desc" }, { id: "desc" }],
  "price-asc": [{ price: "asc" }],
  "price-desc": [{ price: "desc" }],
  name: [{ name: "asc" }],
};

/** A sort from the address bar, or the default (never an inherited name like "constructor"). */
export function pickSort(s?: string) {
  return s && Object.hasOwn(SORTS, s) ? SORTS[s] : SORTS.popular;
}

/** A page number from the address bar: a whole number from 1 to 10,000. */
export function pageParam(v?: string) {
  const n = Math.floor(Number(v));
  return Number.isSafeInteger(n) && n > 0 ? Math.min(n, 10_000) : 1;
}

/** In-stock / special-order products first, then out of stock. */
export function withStockFirst(order: Prisma.ProductOrderByWithRelationInput[]) {
  return [{ stockStatus: "asc" } as Prisma.ProductOrderByWithRelationInput, ...order];
}

/**
 * Picture for every category in ONE query: the first photo of its best-stocked, buyable product.
 * (Was one query per category: ~180 queries each time the catalogue cache refreshed.)
 */
export async function categoryCoverImages(): Promise<Map<number, string>> {
  const rows = await prisma.$queryRaw<{ categoryId: number; url: string }[]>`
    SELECT categoryId, url FROM (
      SELECT pc.categoryId AS categoryId,
             (SELECT pi.url FROM ProductImage pi WHERE pi.productId = p.id ORDER BY pi.position ASC LIMIT 1) AS url,
             ROW_NUMBER() OVER (PARTITION BY pc.categoryId ORDER BY p.stockQty DESC, p.id ASC) AS rn
      FROM ProductCategory pc
      JOIN Product p ON p.id = pc.productId
      WHERE p.status = 'active' AND p.stockStatus <> 'out_of_stock'
        AND EXISTS (SELECT 1 FROM ProductImage x WHERE x.productId = p.id)
        -- never use a product kept off the home page (condoms, pregnancy and HIV tests…) as a category picture
        AND NOT EXISTS (SELECT 1 FROM ProductCategory hc JOIN Category h ON h.id = hc.categoryId
                        WHERE hc.productId = p.id AND h.slug IN (${Prisma.join(HOME_HIDDEN_CATEGORIES)}))
        ${Prisma.join(HOME_HIDDEN_NAMES.map((n) => Prisma.sql`AND p.name NOT LIKE ${`%${n}%`}`), " ")}
    ) WHERE rn = 1`;
  const covers = new Map(rows.map((r) => [Number(r.categoryId), r.url]));
  // A product chosen on the category's edit page wins over the automatic pick.
  const chosen = await prisma.category.findMany({ where: { coverSku: { not: null } }, select: { id: true, coverSku: true } });
  if (chosen.length) {
    const photos = await prisma.product.findMany({
      where: { status: "active", sku: { in: chosen.map((c) => c.coverSku!) } },
      select: { sku: true, images: { take: 1, orderBy: { position: "asc" }, select: { url: true } } },
    });
    for (const c of chosen) {
      const url = photos.find((p) => p.sku === c.coverSku)?.images[0]?.url;
      if (url) covers.set(c.id, url);
    }
  }
  return covers;
}

export type DirectoryCategory = { id: number; name: string; slug: string; parentId: number | null; topId: number; depth: number; position: number; count: number; image: string | null };

/**
 * Every active category with its product count, top-level group and a picture (the best-stocked product in it).
 * Used by the "All Categories" page; cached and refreshed with the catalog.
 */
export const getCategoryDirectory = cache(
  unstable_cache(
    async (): Promise<DirectoryCategory[]> => {
      const cats = await prisma.category.findMany({ where: { isActive: true }, select: { id: true, name: true, slug: true, parentId: true, position: true } });
      const counts = await prisma.productCategory.groupBy({ by: ["categoryId"], where: { product: visible }, _count: { _all: true } });
      const countOf = new Map(counts.map((c) => [c.categoryId, c._count._all]));
      const byId = new Map(cats.map((c) => [c.id, c]));
      const top = (id: number): [number, number] => {
        let c = byId.get(id)!, depth = 0;
        while (c.parentId && byId.has(c.parentId) && depth < 10) { c = byId.get(c.parentId)!; depth++; }
        return [c.id, depth];
      };
      const withCounts = cats.filter((c) => (countOf.get(c.id) ?? 0) > 0);
      const images = await categoryCoverImages();
      return withCounts.map((c) => {
        const [topId, depth] = top(c.id);
        return { ...c, topId, depth, count: countOf.get(c.id) ?? 0, image: images.get(c.id) ?? null };
      });
    },
    ["category-directory"],
    { tags: [TAGS.catalog], revalidate: 3600 },
  ),
);

/** One "Shop by Category" tile chosen in Admin → Home Page Control: the category and the product whose photo it shows. */
export type HomeTile = { slug: string; sku: string };

/** Reads the saved tile list; anything unreadable counts as "no choice made" (the home page then picks tiles itself). */
export function parseHomeTiles(value: string | undefined): HomeTile[] {
  try {
    const list: unknown = JSON.parse(value || "[]");
    if (!Array.isArray(list)) return [];
    return list
      .filter((t): t is HomeTile => !!t && typeof t === "object" && typeof (t as HomeTile).slug === "string")
      .map((t) => ({ slug: t.slug.trim(), sku: typeof t.sku === "string" ? t.sku.trim().toUpperCase() : "" }))
      .filter((t) => t.slug);
  } catch {
    return [];
  }
}

/** Block slug → SKU of the product whose photo a hero/promo block shows (Admin → Home Page Control → edit block). */
export function parseBlockPictures(value: string | undefined): Record<string, string> {
  try {
    const v: unknown = JSON.parse(value || "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, s]) => typeof s === "string" && s).map(([k, s]) => [k, (s as string).trim().toUpperCase()]));
  } catch {
    return {};
  }
}

/** SKUs saved as "A,B C" (commas, spaces or new lines), in order, without repeats. */
export function parseSkus(value: string | undefined): string[] {
  return [...new Set((value || "").split(/[\s,]+/).map((s) => s.trim().toUpperCase()).filter(Boolean))];
}
