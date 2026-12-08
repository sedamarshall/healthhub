import { prisma } from "@/lib/db";
import { saveCondition } from "../actions-more";
import { categoryTree } from "../products/categoryTree";
import { CategoryPicker } from "../products/CategoryPicker";
import { FInput, FTextarea, ModuleHeader, Section, StatusPill } from "../ui/kit";
import { ActionForm, SaveButtons, UploadBox } from "../ui/kit-client";

export async function ConditionEditor({ id }: { id?: number }) {
  const [tree, c] = await Promise.all([
    categoryTree(),
    id ? prisma.condition.findUnique({ where: { id }, include: { categories: true, products: { include: { product: { select: { sku: true } } } } } }) : null,
  ]);
  return (
    <ActionForm action={saveCondition}>
      {c && <input type="hidden" name="id" value={c.id} />}
      <ModuleHeader title={c ? "Edit Condition" : "Create Condition"} back="/admin/conditions">
        <StatusPill name="isActive" defaultValue={c && !c.isActive ? "off" : "on"} options={[["on", "Visible"], ["off", "Hidden"]]} />
      </ModuleHeader>
      <Section title="Basic Information">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_240px] sm:gap-6">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FInput label="Condition name" name="name" required defaultValue={c?.name} />
              <FInput label="Slug (auto if empty)" name="slug" defaultValue={c?.slug} />
            </div>
            <FInput label="One-line summary (shown on the card)" name="summary" maxLength={200} defaultValue={c?.summary} />
            <FInput label="Sort order (lower shows first)" name="position" type="number" defaultValue={c?.position ?? 0} />
          </div>
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {c?.image && <img src={c.image} alt="" className="mb-3 h-28 w-full rounded-xl bg-[#f9fafb] object-cover" />}
            <UploadBox name="image" title={c?.image ? "Replace image" : "Upload image"} />
            {c?.image ? (
              <label className="mt-2 flex items-center gap-2 text-xs text-[#495057]">
                <input type="checkbox" name="removeImage" className="accent-[#a10fe4]" /> Remove image (use a product photo instead)
              </label>
            ) : (
              <p className="mt-2 text-xs text-[#919eab]">No image? The shop shows a photo of one of its products.</p>
            )}
          </div>
        </div>
      </Section>
      <Section title="Products">
        <div className="space-y-4">
          <CategoryPicker categories={tree} selected={c?.categories.map((x) => x.categoryId) ?? []} withParents={false} label="Linked categories" />
          <p className="-mt-2 text-xs text-[#919eab]">Every product in these categories appears under the condition. Pick specific sub-categories (e.g. Antacid, not all of Digestive Health).</p>
          <FTextarea label="Extra products by SKU (space, comma or one per line)" name="skus" rows={3} defaultValue={c?.products.map((p) => p.product.sku).join(", ")} />
        </div>
      </Section>
      <Section title="Information for customers">
        <div className="space-y-4">
          <FTextarea label="About this condition (short paragraphs, plain text)" name="description" rows={7} defaultValue={c?.description} />
          <FTextarea label="Common questions, one per line as: Question? | Answer" name="faq" rows={5} defaultValue={c?.faq} />
          <p className="text-xs text-[#919eab]">Please have a pharmacist check the medical wording. The questions can also show in Google results.</p>
        </div>
      </Section>
      <SaveButtons cancel="/admin/conditions" />
    </ActionForm>
  );
}
