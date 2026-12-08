import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { conditionProducts } from "@/lib/conditions";
import { deleteCondition } from "../actions-more";
import { Actions, DataTable, IconAction, IconLink, ModuleHeader, PrimaryLink, ThumbCell, Toolbar } from "../ui/kit";
import { AdminPagination, Badge } from "../ui/widgets";

export const metadata = { title: "Conditions" };
const PER = 15;

export default async function ConditionsList({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff(["admin"]);
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.ConditionWhereInput = {
    ...(sp.q ? { name: { contains: sp.q } } : {}),
    ...(sp.status === "visible" ? { isActive: true } : sp.status === "hidden" ? { isActive: false } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.condition.count({ where }),
    prisma.condition.findMany({
      where,
      orderBy: [{ position: "asc" }, { name: "asc" }],
      skip: (page - 1) * PER,
      take: PER,
      include: { categories: { include: { category: { select: { name: true } } } }, _count: { select: { products: true } } },
    }),
  ]);
  const counts = await Promise.all(rows.map((c) => prisma.product.count({ where: conditionProducts(c) })));

  return (
    <div>
      <ModuleHeader title="Shop by Condition">
        <PrimaryLink href="/admin/conditions/new">Create Condition</PrimaryLink>
      </ModuleHeader>
      <p className="-mt-3 mb-5 text-sm text-[#495057]">Each condition shows every product in its linked categories, plus products added by SKU. Conditions with no products are hidden from the shop.</p>
      <Toolbar action="/admin/conditions" params={sp} filters={[{ name: "status", label: "Status", options: [{ value: "visible", label: "Visible" }, { value: "hidden", label: "Hidden" }] }]} />
      <DataTable head={["Image", "Condition", "Linked categories", "Products", "Order", "Status", "Action"]} empty={!rows.length}>
        {rows.map((c, i) => (
          <tr key={c.id}>
            <td><ThumbCell src={c.image} title="" /></td>
            <td className="font-medium">
              {c.name}
              {c.summary && <span className="block max-w-[260px] truncate text-xs font-normal text-[#919eab]">{c.summary}</span>}
            </td>
            <td className="max-w-[260px] whitespace-normal text-sm">
              {c.categories.map((x) => x.category.name).join(", ") || "-"}
              {c._count.products > 0 && <span className="block text-xs text-[#919eab]">+ {c._count.products} by SKU</span>}
            </td>
            <td>{counts[i]}</td>
            <td>{c.position}</td>
            <td>{!c.isActive ? <Badge tone="neutral">Hidden</Badge> : counts[i] ? <Badge tone="success">Visible</Badge> : <Badge tone="warning">No products</Badge>}</td>
            <td>
              <Actions>
                <IconLink href={`/conditions/${c.slug}`} kind="view" label="View in shop" />
                <IconLink href={`/admin/conditions/${c.id}`} kind="edit" label="Edit condition" />
                <IconAction action={deleteCondition} kind="delete" label="Delete condition" fields={{ id: c.id }} confirm={`Delete the condition "${c.name}"? Products are not affected.`} />
              </Actions>
            </td>
          </tr>
        ))}
      </DataTable>
      <AdminPagination base="/admin/conditions" params={{ ...sp, page: undefined }} page={page} pages={Math.ceil(total / PER)} />
    </div>
  );
}
