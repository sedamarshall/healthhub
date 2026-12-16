import { prisma } from "@/lib/db";
import { STORE } from "@/lib/config";
import { getSettings } from "@/lib/settings";
import { indexingAllowed } from "@/lib/seo";
import { canPurchase, saleActive } from "@/lib/utils";

export const dynamic = "force-dynamic";

/**
 * /google-merchant.xml — product feed for Google Merchant Center (free listings and Shopping ads).
 * Merchant Center fetches it once a day. Built from the live catalogue, so prices and stock follow it.
 *
 * Left out on purpose: prescription-only medicines (rxClass "pom", Google does not allow them without
 * certification), products still flagged for review, drafts, and products without a price or picture.
 */
export async function GET() {
  const headers = { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" };
  const s = await getSettings();
  const abs = (p: string) => new URL(p, STORE.appUrl).toString();

  // Empty until MERCHANT_FEED=on is set in .env, so prescription-only medicines never reach Google before
  // the pharmacist has marked them (rxClass "pom"). Test copies (new.healthhub.ke, local) stay empty too.
  const products = indexingAllowed() && process.env.MERCHANT_FEED === "on"
    ? await prisma.product.findMany({
        where: { status: "active", rxClass: { not: "pom" }, needsReview: false, price: { gt: 0 } },
        orderBy: { id: "asc" },
        select: {
          id: true, sku: true, slug: true, name: true, brand: true, descriptionText: true,
          price: true, salePrice: true, saleStartsAt: true, saleEndsAt: true,
          status: true, stockStatus: true, stockQty: true,
          categories: { select: { category: { select: { name: true } } }, take: 1 },
        },
      })
    : [];

  // Pictures are loaded in one separate query: Prisma 6 panics ("no entry found for key") when it
  // loads nested images for thousands of products at once.
  const pictures = new Map<number, string[]>();
  if (products.length) {
    const rows = await prisma.productImage.findMany({
      orderBy: [{ productId: "asc" }, { position: "asc" }, { id: "asc" }],
      select: { productId: true, url: true },
    });
    for (const r of rows) {
      const list = pictures.get(r.productId) ?? [];
      if (list.length < 11) list.push(abs(r.url));
      pictures.set(r.productId, list);
    }
  }

  const items = products.filter((p) => pictures.has(p.id)).map((p) => {
    const [main, ...extra] = pictures.get(p.id)!;
    const description = (p.descriptionText || p.name).slice(0, 5000);
    const sale = saleActive(p);
    const type = p.categories[0]?.category.name;
    return [
      "<item>",
      tag("g:id", p.sku),
      tag("g:title", p.name.slice(0, 150)),
      tag("g:description", description),
      tag("g:link", abs(`/p/${p.slug}`)),
      tag("g:image_link", main),
      ...extra.map((u) => tag("g:additional_image_link", u)),
      tag("g:availability", canPurchase(p) ? "in_stock" : "out_of_stock"),
      tag("g:price", `${p.price} KES`),
      ...(sale ? [tag("g:sale_price", `${p.salePrice} KES`)] : []),
      ...(sale && p.saleStartsAt && p.saleEndsAt
        ? [tag("g:sale_price_effective_date", `${p.saleStartsAt.toISOString()}/${p.saleEndsAt.toISOString()}`)]
        : []),
      tag("g:condition", "new"),
      ...(p.brand ? [tag("g:brand", p.brand)] : []),
      tag("g:identifier_exists", "no"),
      ...(type ? [tag("g:product_type", type)] : []),
      "</item>",
    ].join("\n");
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "<channel>",
    tag("title", s.storeName),
    tag("link", abs("/")),
    tag("description", s.seoDescription),
    ...items,
    "</channel>",
    "</rss>",
    "",
  ].join("\n");

  return new Response(xml, { headers });
}

function tag(name: string, value: string) {
  return `<${name}>${esc(value)}</${name}>`;
}

function esc(s: string) {
  return s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
