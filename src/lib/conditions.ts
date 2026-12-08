import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { TAGS, visible } from "./catalog";

/**
 * "Shop by condition". A condition shows every product in its linked categories plus any products
 * added to it one by one (Admin → Conditions).
 */
export function conditionProducts(c: { id: number; categories: { categoryId: number }[] }): Prisma.ProductWhereInput {
  const ids = c.categories.map((x) => x.categoryId);
  return {
    ...visible,
    OR: [{ conditions: { some: { conditionId: c.id } } }, ...(ids.length ? [{ categories: { some: { categoryId: { in: ids } } } }] : [])],
  };
}

/** Every active condition with its product count and a picture (its own, or its first product's). */
export const getConditions = cache(
  unstable_cache(
    async () => {
      const rows = await prisma.condition.findMany({
        where: { isActive: true },
        orderBy: [{ position: "asc" }, { name: "asc" }],
        select: { id: true, name: true, slug: true, summary: true, image: true, categories: { select: { categoryId: true } } },
      });
      return Promise.all(
        rows.map(async (c) => {
          const where = conditionProducts(c);
          const [count, first] = await Promise.all([
            prisma.product.count({ where }),
            c.image ? null : prisma.product.findFirst({ where: { ...where, images: { some: {} } }, orderBy: [{ featured: "desc" }, { ratingCount: "desc" }], select: { images: { take: 1, orderBy: { position: "asc" }, select: { url: true } } } }),
          ]);
          return { id: c.id, name: c.name, slug: c.slug, summary: c.summary, image: c.image ?? first?.images[0]?.url ?? null, ownImage: !!c.image, count };
        }),
      ).then((list) => list.filter((c) => c.count > 0));
    },
    ["conditions"],
    { tags: [TAGS.catalog], revalidate: 3600 },
  ),
);

/** Admin writes FAQs as one "Question? | Answer" per line. */
export function parseFaq(text: string): { title: string; content: string }[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.split("|"))
    .filter((parts) => parts.length >= 2)
    .map(([q, ...a]) => ({ title: q.trim(), content: a.join("|").trim() }))
    .filter((f) => f.title && f.content);
}
