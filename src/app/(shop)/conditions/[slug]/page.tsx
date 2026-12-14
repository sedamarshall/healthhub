import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { cardSelect, pageParam, pickSort, withStockFirst } from "@/lib/catalog";
import { conditionProducts, getConditions, parseFaq } from "@/lib/conditions";
import { getSettings } from "@/lib/settings";
import { faqGraph } from "@/lib/seo";
import { ProductGrid } from "@/components/ProductCard";
import { Breadcrumbs, Pagination, SortBar } from "@/components/Listing";
import { ShopSidebar, listingFilters } from "@/components/ShopSidebar";
import { JsonLd } from "@/components/JsonLd";
import { RxPrompt } from "@/components/RxPrompt";

const PER_PAGE = 24;
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };

const load = (slug: string) => prisma.condition.findUnique({ where: { slug }, include: { categories: { select: { categoryId: true } } } });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await load((await params).slug);
  if (!c || !c.isActive) return {};
  const count = await prisma.product.count({ where: conditionProducts(c) });
  const description = `${c.summary ? `${c.summary} ` : ""}Shop ${count} genuine product${count === 1 ? "" : "s"} for ${c.name.toLowerCase()} at Health Hub Chemist. Pharmacist advice, same-day delivery in Nairobi and countrywide shipping.`.slice(0, 300);
  return {
    title: `${c.name}: Treatment & Products`,
    description,
    alternates: { canonical: `/conditions/${c.slug}` },
    openGraph: { title: `${c.name} | Health Hub Chemist`, description, url: `/conditions/${c.slug}`, images: [{ url: c.image ?? "/brand/og.png" }] },
  };
}

export default async function ConditionPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const c = await load(slug);
  if (!c || !c.isActive) notFound();

  const page = pageParam(sp.page);
  const where = { ...conditionProducts(c), ...listingFilters(sp) };
  const [total, products, s, all] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({ where, select: cardSelect, orderBy: withStockFirst(pickSort(sp.sort)), skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
    getSettings(),
    getConditions(),
  ]);
  const paragraphs = c.description.split(/\r?\n\s*\r?\n|\r?\n/).map((p) => p.trim()).filter(Boolean);
  const faq = parseFaq(c.faq);
  const others = all.filter((x) => x.id !== c.id).slice(0, 12);
  const base = `/conditions/${c.slug}`;
  const params2 = { sort: sp.sort, instock: sp.instock, minp: sp.minp, maxp: sp.maxp };

  return (
    <div className="container-x py-6">
      {faq.length > 0 && <JsonLd data={faqGraph(faq)} />}
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Shop by Condition", href: "/conditions" }, { name: c.name }]} />

      <section className="mb-8 grid grid-cols-1 gap-6 overflow-hidden rounded-3xl border border-line bg-well/40 p-5 sm:p-8 lg:grid-cols-[1fr_280px]">
        <div className="min-w-0">
          <p className="mb-2 text-sm font-semibold text-brand-700">Shop by condition</p>
          <h1 className="section-title mb-3">{c.name}</h1>
          {c.summary && <p className="mb-3 text-[17px] text-ink">{c.summary}</p>}
          {paragraphs.length > 0 && (
            <details className="group text-[15px] leading-relaxed text-muted">
              <summary className="cursor-pointer list-none">
                <span className="line-clamp-3 group-open:hidden">{paragraphs[0]}</span>
                <span className="mt-1 inline-block font-semibold text-brand-600 group-open:hidden">Read more</span>
              </summary>
              <div className="space-y-3">{paragraphs.map((p, i) => <p key={i}>{p}</p>)}</div>
            </details>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 text-sm text-muted">
            <span className="min-w-[200px] flex-1">This information is general. For advice on your situation, talk to our pharmacist. Prescription medicines need a valid prescription.</span>
            <RxPrompt phone={s.phone} whatsapp={s.whatsapp} className="h-10 shrink-0 rounded-full bg-brand-600 px-5 font-semibold text-white hover:bg-brand-700">
              Ask a pharmacist
            </RxPrompt>
          </div>
        </div>
        {c.image && (
          <div className="relative hidden aspect-square overflow-hidden rounded-2xl bg-white lg:block">
            <Image src={c.image} alt={c.name} fill sizes="280px" className="object-cover" priority />
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
        <div className="hidden lg:block"><ShopSidebar base={base} params={params2} /></div>
        <div className="min-w-0">
          <h2 className="mb-4 font-heading text-2xl font-bold text-ink">Products for {c.name.toLowerCase()}</h2>
          <SortBar base={base} params={params2} total={total} shown={products.length} />
          {products.length ? (
            <ProductGrid products={products} cols="md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" priorityCount={3} />
          ) : (
            <p className="rounded-2xl border border-line p-10 text-center text-muted">No products match these filters.</p>
          )}
          <Pagination base={base} params={params2} page={page} pages={Math.ceil(total / PER_PAGE)} />

          {faq.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-4 font-heading text-2xl font-bold text-ink">Common questions</h2>
              <div className="divide-y divide-line rounded-2xl border border-line">
                {faq.map((f, i) => (
                  <details key={i} className="group p-5">
                    <summary className="cursor-pointer list-none font-semibold text-ink after:float-right after:content-['+'] group-open:after:content-['−']">{f.title}</summary>
                    <p className="mt-2 text-[15px] text-muted">{f.content}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {others.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-4 font-heading text-xl font-bold text-ink">Other conditions</h2>
              <div className="flex flex-wrap gap-2">
                {others.map((o) => (
                  <Link key={o.id} href={`/conditions/${o.slug}`} className="rounded-full border border-line px-4 py-2 text-sm font-medium hover:border-brand-600 hover:text-brand-600">{o.name}</Link>
                ))}
                <Link href="/conditions" className="rounded-full bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-100">View all</Link>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
