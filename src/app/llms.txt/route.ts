import { prisma } from "@/lib/db";
import { STORE } from "@/lib/config";
import { getSettings } from "@/lib/settings";
import { indexingAllowed } from "@/lib/seo";
import { getConditions } from "@/lib/conditions";

export const dynamic = "force-dynamic";

/**
 * /llms.txt — a short plain-text summary of the shop for AI assistants (ChatGPT, Gemini, Perplexity,
 * Claude), so they describe and link to Health Hub Chemist correctly. Built from Admin → Settings.
 */
export async function GET() {
  const headers = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" };
  if (!indexingAllowed()) return new Response("# Preview copy\n\nThis is a test copy. The live shop is https://healthhub.ke\n", { headers });

  const [s, categories, conditions] = await Promise.all([
    getSettings(),
    prisma.category.findMany({ where: { isActive: true, parentId: null }, orderBy: [{ position: "asc" }, { id: "asc" }], select: { name: true, slug: true } }),
    getConditions(),
  ]);
  const url = (p: string) => new URL(p, STORE.appUrl).toString();

  const lines = [
    `# ${s.storeName}`,
    "",
    `> ${s.seoDescription}`,
    "",
    `${s.storeName} is a licensed retail pharmacy in Kenya selling genuine medicines, vitamins and supplements, baby care, skin care and personal care products online.`,
    "",
    "## Key facts",
    `- Location: ${s.address}, Kenya`,
    `- Phone / WhatsApp: ${s.phone}`,
    ...(s.branch2Name ? [`- Second shop: ${s.branch2Name}, ${s.branch2Address}${s.branch2Phone ? `, phone ${s.branch2Phone}` : ""}${s.branch2Hours ? ` (${s.branch2Hours})` : ""}`] : []),
    `- Email: ${s.email}`,
    ...(s.ppbLicence ? [`- Licensed by the Pharmacy and Poisons Board (Kenya), licence ${s.ppbLicence}`] : []),
    "- Delivery: same-day in Nairobi and countrywide shipping across Kenya",
    "- Payment: M-Pesa, Airtel Money, Visa and Mastercard",
    "- Prescription-only medicines are dispensed after a pharmacist reviews an uploaded prescription",
    "- Prices are in Kenya shillings (KES)",
    "",
    "## Main pages",
    `- [Shop all categories](${url("/categories")})`,
    `- [Shop by health condition](${url("/conditions")})`,
    `- [Upload a prescription](${url("/prescription")})`,
    `- [Search products](${url("/search")})`,
    `- [Frequently asked questions](${url("/faq")})`,
    `- [About us](${url("/about-us")})`,
    `- [Contact](${url("/contact")})`,
    `- [Track an order](${url("/track-order")})`,
    `- [Shipping policy](${url("/shipping-policy")})`,
    `- [Return and refund policy](${url("/return-refund-policy")})`,
    "",
    "## Categories",
    ...categories.map((c) => `- [${c.name}](${url(`/c/${c.slug}`)})`),
    "",
    ...(conditions.length ? ["## Health conditions", ...conditions.map((c) => `- [${c.name}](${url(`/conditions/${c.slug}`)})${c.summary ? `: ${c.summary}` : ""}`), ""] : []),
    "## Optional",
    `- [Full sitemap](${url("/sitemap.xml")})`,
    `- [Terms](${url("/terms")})`,
    `- [Privacy policy](${url("/privacy-policy")})`,
    "",
  ];
  return new Response(lines.join("\n"), { headers });
}
