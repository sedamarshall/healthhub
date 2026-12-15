import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getCategoryDirectory } from "@/lib/catalog";
import { Breadcrumbs, Pagination } from "@/components/Listing";
import { CategoryIcon } from "@/components/CategoryIcon";
import { RailArrows } from "@/components/RailArrows";
import { ScrollToActive } from "@/components/ScrollToActive";

export const metadata: Metadata = {
  title: "All Categories",
  description: "Browse every category at Health Hub Chemist: medicines, vitamins, skin care, baby & mum, first aid, devices and more.",
  alternates: { canonical: "/categories" },
};

const PER_PAGE = 32; // 4 full rows of 8 on desktop

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ group?: string; page?: string }> }) {
  const sp = await searchParams;
  const all = await getCategoryDirectory();
  const groups = all.filter((c) => c.depth === 0).sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  const group = groups.find((g) => g.slug === sp.group);

  // All: the main groups first, then every sub-category, biggest first.
  // A group: its sub-categories (any depth), biggest first; a group without any shows itself.
  let list = group
    ? all.filter((c) => c.topId === group.id && c.id !== group.id).sort((a, b) => b.count - a.count)
    : [...groups, ...all.filter((c) => c.depth > 0).sort((a, b) => b.count - a.count)];
  if (group && !list.length) list = [group];

  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(sp.page) || 1));
  const shown = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const pill = (active: boolean) =>
    `shrink-0 whitespace-nowrap rounded-full px-5 py-2.5 text-[15px] font-semibold transition-colors ${active ? "bg-brand-600 text-white" : "border border-line bg-white text-ink hover:border-brand-600 hover:text-brand-600"}`;

  return (
    <div className="container-x py-6 sm:py-8">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Categories", href: group ? "/categories" : undefined }, ...(group ? [{ name: group.name }] : [])]} />

      {/* No visible heading: the group pills say where you are. Screen readers and search engines still get one. */}
      <h1 className="sr-only">{group ? `${group.name} categories` : "All categories"}</h1>

      {/* Group filter */}
      <div className="mb-6 mt-2 flex items-center gap-3 sm:mb-8">
        <nav id="cat-groups" aria-label="Category groups" className="scrollbar-none relative flex flex-1 gap-2 overflow-x-auto scroll-smooth">
          <Link href="/categories" className={pill(!group)} aria-current={!group ? "page" : undefined}>All Categories</Link>
          {groups.map((g) => (
            <Link key={g.id} href={`/categories?group=${g.slug}`} className={pill(group?.id === g.id)} aria-current={group?.id === g.id ? "page" : undefined}>
              {g.name}
            </Link>
          ))}
        </nav>
        <div className="hidden sm:block"><RailArrows target="cat-groups" /></div>
        <ScrollToActive key={group?.slug ?? "all"} target="cat-groups" />
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
        {shown.map((c) => (
          <li key={c.id}>
            {/* Same look as the product cards: a white card with the picture on a soft grey panel. */}
            <Link href={`/c/${c.slug}`} className="group block h-full rounded-2xl border border-line bg-white p-2 pb-3 transition hover:border-brand-600 hover:shadow-[0_8px_20px_rgba(161,15,228,0.12)] sm:p-2.5 sm:pb-3.5" title={c.name}>
              <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-[#f4f3f5]">
                {c.image ? (
                  <Image src={c.image} alt="" fill sizes="(max-width: 640px) 45vw, 180px" className="object-contain p-4 mix-blend-multiply transition duration-300 group-hover:scale-105 sm:p-5" />
                ) : (
                  <CategoryIcon slug={c.slug} name={c.name} size={64} />
                )}
              </div>
              <p className="mt-2.5 truncate px-1 text-center text-[15px] font-semibold text-ink group-hover:text-brand-600">{c.name}</p>
              <p className="text-center text-xs text-muted">{c.count.toLocaleString()} product{c.count === 1 ? "" : "s"}</p>
            </Link>
          </li>
        ))}
      </ul>

      {group && (
        <div className="mt-8 flex justify-center">
          <Link href={`/c/${group.slug}`} className="inline-flex h-12 items-center gap-2 rounded-full bg-brand-600 px-6 text-[15px] font-semibold text-white hover:bg-brand-700">
            Shop all {group.name} ({group.count.toLocaleString()})
          </Link>
        </div>
      )}

      <Pagination base="/categories" params={{ group: group?.slug }} page={page} pages={pages} />
    </div>
  );
}

