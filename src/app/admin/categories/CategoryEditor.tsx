import { prisma } from "@/lib/db";
import { saveCategory } from "../actions";
import { categoryTree } from "../products/categoryTree";
import { FInput, FSelect, ModuleHeader, Section, StatusPill } from "../ui/kit";
import { ActionForm, SaveButtons } from "../ui/kit-client";
import { ProductPicker } from "../ui/ProductPicker";

export async function CategoryEditor({ id }: { id?: number }) {
  const [tree, cat] = await Promise.all([categoryTree(), id ? prisma.category.findUnique({ where: { id } }) : null]);
  const cover = cat?.coverSku
    ? await prisma.product.findUnique({ where: { sku: cat.coverSku }, select: { sku: true, name: true, price: true, images: { take: 1, orderBy: { position: "asc" }, select: { url: true } } } })
    : null;
  return (
    <ActionForm action={saveCategory}>
      {cat && <input type="hidden" name="id" value={cat.id} />}
      <ModuleHeader title={cat ? "Edit Category" : "Create New Category"} back="/admin/categories">
        <StatusPill name="isActive" defaultValue={cat && !cat.isActive ? "off" : "on"} options={[["on", "Active"], ["off", "Hidden"]]} />
      </ModuleHeader>
      <Section title="Basic Information">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
          <FInput label="Category Name" name="name" required defaultValue={cat?.name} />
          <FInput label="Slug (auto if empty)" name="slug" defaultValue={cat?.slug} />
          <FSelect label="Parent Category" name="parentId" defaultValue={cat?.parentId ?? ""}>
            <option value="">(top level)</option>
            {tree.filter((c) => c.id !== cat?.id).map((c) => <option key={c.id} value={c.id}>{"— ".repeat(c.depth)}{c.name}</option>)}
          </FSelect>
          <FInput label="Sort Order" name="position" type="number" defaultValue={cat?.position ?? 0} />
        </div>
      </Section>
      <Section title="Category Picture">
        <ProductPicker
          name="coverSku"
          max={1}
          initial={cover ? [{ sku: cover.sku, name: cover.name, price: cover.price, image: cover.images[0]?.url ?? null }] : []}
          note="The category shows this product's photo in the shop (All Categories, search and the home page tiles). Leave it empty and the shop uses its best-stocked product. A home page tile with its own product chosen in Home Page Control keeps that one."
        />
      </Section>
      <SaveButtons cancel="/admin/categories" />
    </ActionForm>
  );
}
