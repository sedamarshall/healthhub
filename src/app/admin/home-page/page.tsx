import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { parseHomeTiles, parseSkus } from "@/lib/catalog";
import { deleteHomeBlock, saveSettingsForm, toggleHomeBlock } from "../actions-more";
import type { PickedProduct } from "../actions-search";
import { Actions, DataTable, IconAction, IconLink, ModuleHeader, PrimaryLink, Section, Toolbar, fmtDate } from "../ui/kit";
import { ActionForm, SaveButtons } from "../ui/kit-client";
import { ProductPicker } from "../ui/ProductPicker";
import { Badge } from "../ui/widgets";
import { TilesEditor } from "./TilesEditor";

export const metadata = { title: "Home Page Control" };
const TYPE: Record<string, string> = { hero: "Hero slider", promo: "Promo banner" };

/** Home Page Control (reference): the hero slides and promo banners shown on the shop's home page. */
export default async function HomePageControl({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff(["admin"]);
  const sp = await searchParams;
  const where: Prisma.HomeBlockWhereInput = {
    ...(sp.q ? { OR: [{ name: { contains: sp.q } }, { title: { contains: sp.q } }, { slug: { contains: sp.q } }] } : {}),
    ...(sp.status === "active" ? { isActive: true } : sp.status === "inactive" ? { isActive: false } : {}),
    ...(sp.type ? { type: sp.type } : {}),
  };
  const [rows, settings, cats] = await Promise.all([
    prisma.homeBlock.findMany({ where, orderBy: [{ type: "asc" }, { position: "asc" }, { id: "asc" }] }),
    getSettings(),
    prisma.category.findMany({ where: { isActive: true }, orderBy: [{ position: "asc" }, { name: "asc" }], select: { id: true, name: true, slug: true, parentId: true } }),
  ]);
  const tilePicks = parseHomeTiles(settings.homeTiles);
  const ourSkus = parseSkus(settings.homeOurProducts);
  const topSkus = parseSkus(settings.homeTopSellers);
  const dealSkus = parseSkus(settings.homeDeals);
  const bestSkus = parseSkus(settings.homeBestSellers);
  const found = await prisma.product.findMany({
    where: { sku: { in: [...ourSkus, ...topSkus, ...dealSkus, ...bestSkus, ...tilePicks.map((t) => t.sku).filter(Boolean)] } },
    select: { sku: true, name: true, price: true, images: { take: 1, orderBy: { position: "asc" }, select: { url: true } } },
  });
  const picked = (sku: string): PickedProduct | null => {
    const p = found.find((x) => x.sku === sku);
    return p ? { sku: p.sku, name: p.name, price: p.price, image: p.images[0]?.url ?? null } : null;
  };
  // Categories as a tree (top level first, each followed by its sub-categories) for the tile dropdowns.
  const categoryOptions: { slug: string; name: string; depth: number }[] = [];
  const addTree = (parentId: number | null, depth: number) => {
    for (const c of cats.filter((x) => x.parentId === parentId)) {
      categoryOptions.push({ slug: c.slug, name: c.name, depth });
      if (depth < 3) addTree(c.id, depth + 1);
    }
  };
  addTree(null, 0);
  const now = new Date();
  const live = (b: (typeof rows)[number]) => b.isActive && (!b.startsAt || b.startsAt <= now) && (!b.endsAt || b.endsAt > now);

  return (
    <div>
      <ModuleHeader title="Home Page Control">
        <PrimaryLink href="/admin/home-page/new">Add Block</PrimaryLink>
      </ModuleHeader>
      <Toolbar
        action="/admin/home-page"
        params={sp}
        filters={[
          { name: "status", label: "Status", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }] },
          { name: "type", label: "Type", options: Object.entries(TYPE).map(([value, label]) => ({ value, label })) },
        ]}
      />
      <DataTable head={["Block Name", "Slug", "Type", "Order", "Schedule", "Status", "Action"]} empty={!rows.length}>
        {rows.map((b) => (
          <tr key={b.id}>
            <td>
              <Link href={`/admin/home-page/${b.id}`} className="flex items-center gap-3 hover:text-[#a10fe4]">
                <span className="h-10 w-16 shrink-0 overflow-hidden rounded-lg" style={{ background: b.type === "promo" ? b.bgColor : "#560879" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {b.type === "hero" && b.photo ? <img src={b.photo} alt="" className="h-full w-full object-cover" /> : b.image && <img src={b.image} alt="" className="h-full w-full object-contain" />}
                </span>
                <span className="font-semibold">{b.name}</span>
              </Link>
            </td>
            <td className="!text-[#495057]">{b.slug}</td>
            <td>{TYPE[b.type] ?? b.type}</td>
            <td>{b.position}</td>
            <td className="whitespace-nowrap text-xs !text-[#637381]">{b.startsAt || b.endsAt ? `${b.startsAt ? fmtDate(b.startsAt) : "Now"} → ${b.endsAt ? fmtDate(b.endsAt) : "No end"}` : "Always"}</td>
            <td>
              <form action={toggleHomeBlock}>
                <input type="hidden" name="id" value={b.id} />
                <button title="Click to switch on or off">
                  <Badge tone={live(b) ? "success" : b.isActive ? "warning" : "neutral"}>{live(b) ? "Active" : b.isActive ? "Scheduled" : "Inactive"}</Badge>
                </button>
              </form>
            </td>
            <td>
              <Actions>
                <IconLink href="/" kind="view" label="View home page" />
                <IconLink href={`/admin/home-page/${b.id}`} kind="edit" label="Edit block" />
                <IconAction action={deleteHomeBlock} kind="delete" label="Delete block" fields={{ id: b.id }} confirm={`Delete "${b.name}"? It will disappear from the home page.`} />
              </Actions>
            </td>
          </tr>
        ))}
      </DataTable>
      <p className="mt-4 text-xs text-[#919eab]">Hero slides rotate at the top of the home page. Promo banners show three across, below the product tabs. Lower order numbers show first.</p>

      <div className="mt-8 space-y-6">
        <ActionForm action={saveSettingsForm}>
          <input type="hidden" name="_keys" value="homeDeals" />
          <Section title="Daily Deals: hand-picked">
            <p className="mb-4 text-sm text-[#495057]">
              &quot;Daily Deals You&apos;ll Love&quot; shows products on sale first, then these, in this order (12 at most). Products that are out of stock are skipped. Remove all of them to show the products with &quot;Feature on home page&quot; switched on instead.
            </p>
            <ProductPicker name="homeDeals" initial={dealSkus.map(picked).filter((p): p is PickedProduct => !!p)} max={12} note={null} />
          </Section>
          <SaveButtons saveLabel="Save products" />
        </ActionForm>

        <ActionForm action={saveSettingsForm}>
          <input type="hidden" name="_keys" value="homeBestSellers" />
          <Section title="Best Selling Products: hand-picked">
            <p className="mb-4 text-sm text-[#495057]">
              The green Best Selling row shows exactly these products, in this order. Products that are out of stock are skipped. Remove all of them to show the products with &quot;Feature on home page&quot; switched on instead.
            </p>
            <ProductPicker name="homeBestSellers" initial={bestSkus.map(picked).filter((p): p is PickedProduct => !!p)} max={12} note={null} />
          </Section>
          <SaveButtons saveLabel="Save products" />
        </ActionForm>

        <ActionForm action={saveSettingsForm}>
          <input type="hidden" name="_keys" value="homeTiles" />
          <Section title="Shop by Category tiles">
            <p className="mb-4 text-sm text-[#495057]">
              The category tiles on the home page, in this order. For each tile you can choose the product whose photo it shows; leave it empty and the shop picks one itself. Remove every tile to go back to the first 12 categories.
            </p>
            <TilesEditor name="homeTiles" initial={tilePicks.map((t) => ({ slug: t.slug, product: t.sku ? picked(t.sku) : null }))} categories={categoryOptions} />
          </Section>
          <SaveButtons saveLabel="Save tiles" />
        </ActionForm>

        <ActionForm action={saveSettingsForm}>
          <input type="hidden" name="_keys" value="homeTopSellers" />
          <Section title="Top Selling Products: hand-picked">
            <p className="mb-4 text-sm text-[#495057]">
              Up to 6 products for the yellow Top Selling band. Products 1 to 3 show under &quot;Popular Now&quot; (the first one also in the big picture), 4 to 6 under &quot;Just In&quot;. Empty places, and products that are out of stock, are filled automatically.
            </p>
            <ProductPicker
              name="homeTopSellers"
              initial={topSkus.map(picked).filter((p): p is PickedProduct => !!p)}
              max={6}
              note="Remove all of them to let the shop choose."
            />
          </Section>
          <SaveButtons saveLabel="Save products" />
        </ActionForm>

        <ActionForm action={saveSettingsForm}>
          <input type="hidden" name="_keys" value="homeOurProducts" />
          <Section title="Our Products: hand-picked">
            <p className="mb-4 text-sm text-[#495057]">
              These products show first, in this order, under &quot;All Products&quot; in the Our Products section. The rest of the 12 places are filled with the best-stocked products. Products that are out of stock are skipped.
            </p>
            <ProductPicker
              name="homeOurProducts"
              initial={ourSkus.map(picked).filter((p): p is PickedProduct => !!p)}
              max={12}
              note="Up to 12 products. Remove all of them to let the shop choose."
            />
          </Section>
          <SaveButtons saveLabel="Save products" />
        </ActionForm>

        <p className="text-xs text-[#919eab]">
          Promo banners and hero slides can show a product&apos;s photo: edit the block above and choose the product under &quot;Or use a product&apos;s photo&quot;.
        </p>
      </div>
    </div>
  );
}
