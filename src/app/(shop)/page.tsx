import Link from "next/link";
import Image from "next/image";
import { tileStyle } from "@/lib/tile";
import { prisma } from "@/lib/db";
import { unstable_cache } from "next/cache";
import { cardSelect, categoryCoverImages, getNav, homeVisible, parseBlockPictures, parseHomeTiles, parseSkus, reviveProducts, TAGS, visible } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { storeGraph } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { saleActive } from "@/lib/utils";
import { HeroSlider, type Slide } from "@/components/HeroSlider";
import { getHomeBlocks } from "@/lib/home-blocks";
import { MiniProduct, ProductCard, ProductGrid, ProductRail, SectionHead } from "@/components/ProductCard";
import { RailArrows } from "@/components/RailArrows";
import { ProductTabs } from "@/components/ProductTabs";
import { WeekCountdown } from "@/components/Countdown";
import { ArrowUpRight, HeadsetIcon, ShieldIcon, TruckIcon, WalletIcon } from "@/components/Icons";

const inStock = { ...homeVisible, stockStatus: { not: "out_of_stock" }, images: { some: {} } };

/** Coloured band with the curved white title notch used throughout the reference design. */
function Band({ color, title, subtitle, children }: { color: string; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="container-x py-8">
      <div className={`relative rounded-[32px] px-3 pb-10 pt-32 sm:rounded-[40px] sm:px-6 ${color}`}>
        <div className="absolute left-1/2 top-0 w-[min(520px,88%)] -translate-x-1/2 rounded-b-[40px] bg-white px-6 pb-5 pt-2 text-center">
          <h2 className="section-title">{title}</h2>
          <p className="mt-1.5 text-[15px] text-muted">{subtitle}</p>
        </div>
        {children}
      </div>
    </section>
  );
}

export default async function Home() {
  const [nav, settings] = await Promise.all([getNav(), getSettings()]);
  const bySlug = (s: string) => nav.find((c) => c.slug === s);
  const tabCats = ["multi-vitamins", "first-aid", "medical-diagnostic", "skin-care", "baby-and-mum"].map(bySlug).filter((c): c is NonNullable<typeof c> => !!c);

  // Choices made in Admin → Home Page Control (saving them refreshes the catalog cache below).
  const tilePicks = parseHomeTiles(settings.homeTiles);
  const ourSkus = parseSkus(settings.homeOurProducts);
  const topSkus = parseSkus(settings.homeTopSellers).slice(0, 6);
  const dealSkus = parseSkus(settings.homeDeals);
  const bestSkus = parseSkus(settings.homeBestSellers);

  /** Hand-picked products for a home section, in the chosen order; out-of-stock and hidden ones are skipped. */
  async function picks(skus: string[]) {
    if (!skus.length) return [];
    const list = await prisma.product.findMany({ where: { ...inStock, sku: { in: skus } }, select: { ...cardSelect, sku: true } });
    return list.sort((a, b) => skus.indexOf(a.sku) - skus.indexOf(b.sku));
  }

  /** "Shop by Category" tiles: the categories and photos chosen in admin, else the first 12 categories. */
  async function loadTiles() {
    const covers = await categoryCoverImages();
    if (!tilePicks.length) return nav.slice(0, 12).map((c) => ({ id: c.id, name: c.name, slug: c.slug, image: covers.get(c.id) }));
    const [cats, photos] = await Promise.all([
      prisma.category.findMany({ where: { slug: { in: tilePicks.map((t) => t.slug) }, isActive: true }, select: { id: true, name: true, slug: true } }),
      prisma.product.findMany({
        where: { ...visible, sku: { in: tilePicks.map((t) => t.sku).filter(Boolean) } },
        select: { sku: true, images: { take: 1, orderBy: { position: "asc" }, select: { url: true } } },
      }),
    ]);
    const photoOf = new Map(photos.map((p) => [p.sku, p.images[0]?.url]));
    return tilePicks.flatMap((t) => {
      const c = cats.find((x) => x.slug === t.slug);
      return c ? [{ ...c, image: (t.sku && photoOf.get(t.sku)) || covers.get(c.id) }] : [];
    });
  }

  /** "Our Products" first tab: the products picked in admin (if in stock), then the best-stocked ones. */
  async function loadOurProducts() {
    const [picked, auto] = await Promise.all([
      ourSkus.length ? prisma.product.findMany({ where: { ...inStock, sku: { in: ourSkus } }, select: { ...cardSelect, sku: true } }) : [],
      prisma.product.findMany({ where: inStock, select: cardSelect, orderBy: { stockQty: "desc" }, take: 12 + ourSkus.length }),
    ]);
    picked.sort((a, b) => ourSkus.indexOf(a.sku) - ourSkus.indexOf(b.sku));
    return [...picked, ...auto.filter((p) => !picked.some((x) => x.id === p.id))].slice(0, 12);
  }

  // Home sections are cached (refreshed on admin changes, or every 5 minutes) so the page renders fast.
  const loadHome = unstable_cache(
    async () => {
    const [featured, sale, newest, popular, tiles, all, top, dealPicks, bestPicks] = await Promise.all([
      prisma.product.findMany({ where: { ...homeVisible, featured: true }, select: cardSelect, take: 12 }),
      prisma.product.findMany({ where: { ...inStock, salePrice: { not: null }, OR: [{ saleEndsAt: null }, { saleEndsAt: { gt: new Date() } }] }, select: cardSelect, take: 16 }),
      prisma.product.findMany({ where: inStock, select: cardSelect, orderBy: [{ createdAt: "desc" }, { legacyId: "desc" }], take: 12 }),
      prisma.product.findMany({ where: { ...inStock, stockStatus: "in_stock" }, select: cardSelect, orderBy: { stockQty: "desc" }, skip: 12, take: 6 }),
      loadTiles(),
      loadOurProducts(),
      // Top Selling band picks (Admin → Home Page Control), in the order chosen; out-of-stock ones are skipped
      picks(topSkus),
      picks(dealSkus),
      picks(bestSkus),
  ]);
      return { featured, sale, newest, popular, tiles, all, top, dealPicks, bestPicks };
    },
    ["home"],
    { tags: [TAGS.catalog], revalidate: 300 },
  );
  const h = await loadHome();
  const now = new Date();
  const featured = reviveProducts(h.featured), sale = reviveProducts(h.sale).filter((p) => saleActive(p, now)).slice(0, 8), newest = reviveProducts(h.newest), all = reviveProducts(h.all);
  // Top Selling band: picks 1–3 lead "Popular Now", picks 4–6 lead "Just In"; the automatic lists fill any gaps.
  const top = reviveProducts(h.top);
  const popular = [...top.slice(0, 3), ...reviveProducts(h.popular).filter((p) => !top.some((t) => t.id === p.id))].slice(0, 3);
  const justIn = [...top.slice(3, 6), ...newest.filter((p) => !top.some((t) => t.id === p.id) && !popular.some((x) => x.id === p.id))].slice(0, 3);
  const tiles = h.tiles;

  const img = (s?: string) => (s ? featured.find((p) => p.categories[0]?.category.slug === s)?.images[0]?.url : undefined) ?? undefined;
  const blocks = await getHomeBlocks();
  // Blocks whose picture is a product's photo (chosen when editing the block); falls back to the uploaded image.
  const blockSku = parseBlockPictures(settings.homeBlockPictures);
  const blockPhotos = Object.keys(blockSku).length
    ? await prisma.product.findMany({ where: { ...visible, sku: { in: Object.values(blockSku) } }, select: { sku: true, images: { take: 1, orderBy: { position: "asc" }, select: { url: true } } } })
    : [];
  const blockImage = (b: { slug: string; image?: string | null }) => blockPhotos.find((p) => p.sku === blockSku[b.slug])?.images[0]?.url ?? b.image ?? null;
  const builtInSlides: Slide[] = [
    { tag: "Genuine medicines", badge: "Delivered", title: "Everything you need for wellness in one place.", text: "Over 4,000 medicines, vitamins, baby, skin and personal care products, delivered across Kenya.", href: "/search", cta: "Shop Now", image: featured[0]?.images[0]?.url, photo: "/hero/medicines.webp", alt: "A pharmacist helping a customer choose a product" },
    { tag: "Vitamins & supplements", badge: "Top brands", title: "Boost your health with trusted supplements.", text: "Daily vitamins, immunity boosters and sports nutrition from brands you know.", href: "/c/multi-vitamins", cta: "Shop Vitamins", image: img("multi-vitamins") ?? featured[1]?.images[0]?.url, photo: "/hero/vitamins.webp", alt: "A smiling woman outdoors" },
    { tag: "Skin & personal care", badge: "New in", title: "Top brands for skincare, haircare and more.", text: "La Roche-Posay, Cetaphil, Aveeno and more, at great prices.", href: "/c/skin-care", cta: "Shop Skin Care", image: img("skin-care") ?? featured[2]?.images[0]?.url, photo: "/hero/skincare.webp", alt: "A woman with her skin care products" },
    { tag: "Health devices", badge: "At home", title: "BP monitors, glucometers, thermometers & more.", text: "Check your health at home with reliable diagnostic devices.", href: "/c/medical-diagnostic", cta: "Shop Devices", image: img("medical-diagnostic") ?? featured[3]?.images[0]?.url, photo: "/hero/devices.webp", alt: "A blood pressure check at home" },
  ];
  // Admin → Home Page Control decides the slides; the built-in ones only show if none are active.
  const slides: Slide[] = blocks.hero.length
    ? blocks.hero.map((b) => ({ tag: b.tag, badge: b.badge, title: b.title, text: b.text, href: b.href, cta: b.ctaLabel || "Shop Now", image: blockImage(b) ?? undefined, photo: b.photo ?? undefined, alt: b.title }))
    : builtInSlides;

  const features = [
    { icon: <TruckIcon className="h-6 w-6" />, t: "Fast Delivery", d: "Same day in Nairobi, 1–4 days countrywide" },
    { icon: <HeadsetIcon className="h-6 w-6" />, t: "Pharmacist Support", d: "Licensed pharmacists ready to advise you" },
    { icon: <ShieldIcon className="h-6 w-6" />, t: "100% Genuine", d: "Sourced only from licensed suppliers" },
    { icon: <WalletIcon className="h-6 w-6" />, t: "Secure Payment", d: "M-Pesa, Airtel Money or card via iPay" },
  ];
  // Daily Deals: products on sale, then the hand-picked deals (or, with none picked, the featured products).
  const dealPicks = reviveProducts(h.dealPicks), bestPicks = reviveProducts(h.bestPicks);
  const dealExtras = dealSkus.length ? dealPicks : featured;
  const deals = [...sale, ...dealExtras.filter((f) => !sale.some((s) => s.id === f.id))].slice(0, 12);
  const bestSelling = bestSkus.length ? bestPicks : featured;
  // Each banner shows a picture from its own category (not from the featured list, which can be short).
  const cover = (slug: string) => tiles.find((t) => t.slug === slug)?.image ?? null;
  const builtInBanners = [
    // Same slugs as the seeded promo blocks, so a product photo chosen for them applies here too.
    { title: "Your Health, Our Priority", text: "Vitamins for the whole family", href: "/c/multi-vitamins", cta: "Shop Now", bg: "#ffe9d6", image: blockImage({ slug: "promo-vitamins", image: cover("multi-vitamins") }) },
    { title: "Your Partner in Wellness", text: "Everything for mum & baby", href: "/c/baby-and-mum", cta: "Shop Now", bg: "#d9f3ee", image: blockImage({ slug: "promo-mum-baby", image: cover("baby-and-mum") }) },
    { title: "Health Made Simple", text: "First aid essentials, ready when needed", href: "/c/first-aid", cta: "Shop Now", bg: "#e6ecff", image: blockImage({ slug: "promo-first-aid", image: cover("first-aid") }) },
  ];
  const banners = blocks.promo.length
    ? blocks.promo.map((b) => ({ title: b.title, text: b.text, href: b.href, cta: b.ctaLabel || "Shop Now", bg: b.bgColor, image: blockImage(b) }))
    : builtInBanners;

  return (
    <>
      <JsonLd data={storeGraph(settings)} />
      <section className="container-x pt-4 sm:pt-6"><HeroSlider slides={slides} /></section>

      <section className="container-x py-8">
        <SectionHead title="Daily Deals You'll Love" href="/search?sort=popular" />
        <ProductGrid products={deals} />
      </section>

      <Band color="bg-lime" title="Best Selling Products" subtitle="Our customers' favourites, in stock now">
        {/* One row: 6 across on desktop (4 / 3 / 2 on smaller screens); the arrows scroll to the next set */}
        <ProductRail id="rail-best" products={bestSelling} basis="basis-[calc((100%-12px)/2)] sm:basis-[calc((100%-48px)/3)] lg:basis-[calc((100%-72px)/4)] xl:basis-[calc((100%-80px)/6)]" gap="gap-3 sm:gap-6 xl:gap-4" />
        <div className="mt-8 flex justify-center"><RailArrows target="rail-best" light /></div>
      </Band>

      <section className="container-x py-8">
        <div className="mb-6 flex items-end justify-between gap-3 sm:mb-8">
          <div>
            <h2 className="section-title">Shop by Category</h2>
            <p className="mt-1.5 text-[15px] text-muted">Find what you need, fast</p>
          </div>
          <RailArrows target="rail-cats" />
        </div>
        <div id="rail-cats" className="scrollbar-none flex snap-x gap-3 overflow-x-auto scroll-smooth pb-2 sm:gap-6">
          {tiles.map((c) => (
            <Link key={c.id} href={`/c/${c.slug}`} className="group w-[44%] shrink-0 snap-start sm:w-[23%] lg:w-[15.4%]">
              <div className="relative aspect-square overflow-hidden rounded-2xl border border-line bg-white">
                {c.image && <Image src={c.image} alt="" fill sizes="220px" className="object-contain p-6 transition group-hover:scale-105" />}
              </div>
              <p className="mt-3 text-center text-[15px] font-medium text-ink group-hover:text-brand-600">{c.name}</p>
            </Link>
          ))}
        </div>
        <div className="mt-8 flex justify-center">
          <Link href="/categories" className="group inline-flex h-12 items-center gap-3 rounded-full border border-line bg-white pl-6 pr-1.5 text-[15px] font-semibold text-brand-700 shadow-[0_2px_8px_rgba(145,158,171,0.16)] transition-colors hover:border-brand-600">
            View All Categories
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-white transition-transform group-hover:rotate-45" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17 17 7M8 7h9v9" /></svg>
            </span>
          </Link>
        </div>
      </section>

      <Band color="bg-sun" title="Top Selling Products" subtitle="Popular picks across the store">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.2fr_1.2fr]">
          <div className="flex flex-col justify-between rounded-3xl bg-white p-6">
            <div className="relative mx-auto aspect-square w-full max-w-[260px]">
              {popular[0]?.images[0] && <Image src={popular[0].images[0].url} alt={popular[0].name} fill sizes="260px" className="object-contain" />}
            </div>
            <div className="mt-4 text-center">
              <h3 className="font-heading text-2xl font-bold">Stay Fit. Stay Healthy.</h3>
              <p className="mt-1 text-muted">Vitamins, supplements and sports nutrition.</p>
              <Link href="/c/multi-vitamins" className="mt-5 inline-flex items-center gap-3 rounded-full bg-brand-600 py-1.5 pl-5 pr-1.5 font-semibold text-white hover:bg-brand-700">
                Explore Wellness <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink"><ArrowUpRight className="h-4 w-4" /></span>
              </Link>
            </div>
          </div>
          {[["Popular Now", popular], ["Just In", justIn]].map(([title, list]) => (
            <div key={title as string}>
              <h3 className="mb-4 font-heading text-2xl font-bold">{title as string}</h3>
              <div className="space-y-4">{(list as typeof popular).map((p) => <MiniProduct key={p.id} p={p} />)}</div>
            </div>
          ))}
        </div>
      </Band>

      <section className="container-x py-8">
        <ProductTabs tabs={[{ label: "All Products", slug: null }, ...tabCats.map((c) => ({ label: c.name, slug: c.slug }))]} first={<ProductGrid products={all} />} />
      </section>

      <section className="container-x grid grid-cols-1 gap-6 py-8 md:grid-cols-3">
        {banners.map((b) => (
          <Link key={b.title} href={b.href} className="tile-tint group relative flex min-h-[220px] items-center overflow-hidden rounded-3xl p-7" style={tileStyle(b.bg)}>
            <div className="relative z-10 max-w-[55%]">
              <h4 className="font-heading text-2xl font-bold leading-tight">{b.title}</h4>
              <p className="mt-2 text-muted">{b.text}</p>
              <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white group-hover:bg-brand-700">{b.cta}</span>
            </div>
            {b.image && (
              <div className="tile-photo absolute bottom-4 right-4 top-4 w-[42%]">
                <Image src={b.image} alt="" fill sizes="200px" className="object-contain mix-blend-multiply" />
              </div>
            )}
          </Link>
        ))}
      </section>

      <section className="container-x py-8">
        <SectionHead title="Newly Launched Products" subtitle="Fresh arrivals in our catalogue" arrowsFor="rail-new" />
        <ProductRail id="rail-new" products={newest} />
      </section>

      {sale.length > 0 && (
        <section className="container-x py-8">
          <div className="grid grid-cols-1 gap-6 rounded-[32px] bg-brand-900 p-6 sm:p-10 lg:grid-cols-[360px_1fr]">
            <div className="text-white">
              <p className="font-heading text-lg font-bold text-accent">Limited Time Offer</p>
              <h2 className="mt-2 font-heading text-4xl font-bold">Hot Deals This Week</h2>
              <p className="mt-3 text-white/85">Discounts end Sunday at midnight. Grab them while stocks last.</p>
              <div className="mt-6"><WeekCountdown /></div>
            </div>
            {/* 2 per row up to xl (4 cards), 3 per row on xl (the 4th is hidden) */}
            <div className="grid grid-cols-2 gap-3 sm:gap-6 xl:grid-cols-3">
              {sale.slice(0, 4).map((p, i) => <div key={p.id} className={i === 3 ? "xl:hidden" : ""}><ProductCard p={p} /></div>)}
            </div>
          </div>
        </section>
      )}

      {/* Store promises: the last section on the home page, just above the footer */}
      <section className="container-x grid grid-cols-2 gap-3 py-10 sm:py-12 sm:gap-6 lg:grid-cols-4">
        {features.map((f) => (
          <div key={f.t} className="rounded-2xl border border-line p-4 text-center sm:p-7">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-100 text-brand-700">{f.icon}</span>
            <h3 className="mt-3 font-heading text-base font-bold sm:text-xl">{f.t}</h3>
            <p className="mt-1 text-sm text-muted sm:text-base">{f.d}</p>
          </div>
        ))}
      </section>
    </>
  );
}
