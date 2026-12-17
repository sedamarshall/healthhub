import { prisma } from "@/lib/db";
import { saveHomeBlock } from "../actions-more";
import { ACTIVE_OPTIONS, FDate, FInput, FSelect, FTextarea, ModuleHeader, Section, StatusPill } from "../ui/kit";
import { ActionForm, SaveButtons, UploadBox } from "../ui/kit-client";
import { ProductPicker } from "../ui/ProductPicker";
import { getSettings } from "@/lib/settings";
import { parseBlockPictures } from "@/lib/catalog";

const local = (d: Date | null | undefined) => (d ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

/** Add / edit a home page block, in the reference "Add New Block" layout. */
export async function HomeBlockEditor({ id }: { id?: number }) {
  const b = id ? await prisma.homeBlock.findUnique({ where: { id } }) : null;
  const pictureSku = b ? parseBlockPictures((await getSettings()).homeBlockPictures)[b.slug] : undefined;
  const pictureProduct = pictureSku
    ? await prisma.product.findUnique({ where: { sku: pictureSku }, select: { sku: true, name: true, price: true, images: { take: 1, orderBy: { position: "asc" }, select: { url: true } } } })
    : null;
  return (
    <ActionForm action={saveHomeBlock}>
      {b && <input type="hidden" name="id" value={b.id} />}
      <ModuleHeader title={b ? "Edit Block" : "Add New Block"} back="/admin/home-page">
        <StatusPill name="isActive" defaultValue={b && !b.isActive ? "off" : "on"} options={ACTIVE_OPTIONS} />
      </ModuleHeader>

      <Section title="Basic Information">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
          <FInput label="Block Name" name="name" required defaultValue={b?.name} />
          <FSelect label="Type" name="type" defaultValue={b?.type ?? "hero"}>
            <option value="hero">Hero slider (top of home page)</option>
            <option value="promo">Promo banner (three across)</option>
          </FSelect>
          <FInput label="Slug (optional, made from the name)" name="slug" defaultValue={b?.slug} />
        </div>
      </Section>

      <Section title="Banner Content">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
          <FInput label="Title" name="title" required maxLength={120} defaultValue={b?.title} className="sm:col-span-2" />
          <FTextarea label="Text (optional)" name="text" rows={2} maxLength={240} defaultValue={b?.text} className="sm:col-span-2" />
          <FInput label="Small line above the title (hero only)" name="tag" maxLength={60} defaultValue={b?.tag} />
          <FInput label="Badge, e.g. New in (hero only)" name="badge" maxLength={30} defaultValue={b?.badge} />
          <FInput label="Button label" name="ctaLabel" maxLength={30} defaultValue={b?.ctaLabel ?? "Shop Now"} />
          <FInput label="Button link, e.g. /c/skin-care" name="href" required defaultValue={b?.href ?? "/search"} />
        </div>
      </Section>

      <Section title="Banner Image">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_260px] sm:gap-6">
          <div className="text-sm text-[#495057]">
            <p>Use a clear product or lifestyle photo. PNG or WEBP with a white or transparent background looks best.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#919eab]">
              <li>Hero slider: square image, about 800 × 800 px, shown in a white circle. Not shown when the slide has a background photo (below).</li>
              <li>Promo banner: about 600 × 600 px, shown on the right of the card.</li>
            </ul>
            {b?.image && (
              <label className="mt-4 flex items-center gap-2 text-sm">
                <input type="checkbox" name="removeImage" value="1" className="h-4 w-4 accent-[#a10fe4]" /> Remove the current image
              </label>
            )}
          </div>
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {b?.image && <img src={b.image} alt="" className={`mb-3 h-32 w-full rounded-xl bg-[#f9fafb] object-contain ${b.type === "hero" && b.photo ? "opacity-40" : ""}`} />}
            {b?.image && b.type === "hero" && b.photo && <p className="mb-3 text-xs font-semibold text-[#b78103]">Not shown: this slide uses its background photo.</p>}
            <UploadBox name="image" title={b?.image ? "Replace image" : "Upload banner image"} />
          </div>
        </div>
        <div className="mt-6 border-t border-[rgba(145,158,171,0.2)] pt-5">
          <p className="mb-3 text-sm font-semibold text-[#212529]">Or use a product&apos;s photo</p>
          <ProductPicker
            name="pictureSku"
            max={1}
            initial={pictureProduct ? [{ sku: pictureProduct.sku, name: pictureProduct.name, price: pictureProduct.price, image: pictureProduct.images[0]?.url ?? null }] : []}
            note="When a product is chosen, the banner shows its photo instead of the uploaded image. Remove it (×) to go back to the uploaded image."
          />
        </div>
      </Section>

      <Section title="Background Photo (hero only)">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_260px] sm:gap-6">
          <div className="text-sm text-[#495057]">
            <p>A lifestyle photo that fills the whole slide, with a dark overlay so the text stays readable. When set, it replaces the product image in the white circle.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#919eab]">
              <li>Landscape, about 1600 × 900 px. JPG or WEBP, ideally under 200 KB so it loads fast on mobile data.</li>
              <li>Keep the main subject in the centre or on the right; the text sits on the left.</li>
              <li>Only use photos you own or have the rights to use.</li>
            </ul>
            {b?.photo && (
              <label className="mt-4 flex items-center gap-2 text-sm">
                <input type="checkbox" name="removePhoto" value="1" className="h-4 w-4 accent-[#a10fe4]" /> Remove the current photo
              </label>
            )}
          </div>
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {b?.photo && <img src={b.photo} alt="" className="mb-3 h-32 w-full rounded-xl bg-[#f9fafb] object-cover" />}
            <UploadBox name="photo" title={b?.photo ? "Replace photo" : "Upload background photo"} />
          </div>
        </div>
      </Section>

      <Section title="Display">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
          <FInput label="Order (lower shows first)" name="position" type="number" min={0} defaultValue={b?.position} />
          <FInput label="Background colour (promo), e.g. #ffe9d6" name="bgColor" pattern="#[0-9a-fA-F]{6}" defaultValue={b?.bgColor ?? "#ffe9d6"} />
          <FDate label="Show from (optional)" name="startsAt" defaultValue={local(b?.startsAt)} />
          <FDate label="Show until (optional)" name="endsAt" defaultValue={local(b?.endsAt)} />
        </div>
      </Section>
      <SaveButtons cancel="/admin/home-page" />
    </ActionForm>
  );
}
