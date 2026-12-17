import { STORE } from "./config";
import type { Settings } from "./settings";

/**
 * Search engines and AI assistants (Google, Bing, ChatGPT, Gemini, Perplexity) read schema.org data to
 * understand what a page is. These helpers build it; <JsonLd> (src/components/JsonLd.tsx) prints it.
 */

const abs = (path: string) => new URL(path, STORE.appUrl).toString();
const tel = (p: string) => p.replace(/\s/g, "");

/** Only the real shop address is indexed. Preview and test copies (healthhub.touchinspiration.com,
 *  new.healthhub.ke, localhost) stay out of Google, so they never compete with healthhub.ke.
 *  Override with SEARCH_INDEXING="on" / "off" in .env. */
export function indexingAllowed(): boolean {
  const flag = process.env.SEARCH_INDEXING;
  if (flag === "on") return true;
  if (flag === "off") return false;
  try {
    return ["healthhub.ke", "www.healthhub.ke"].includes(new URL(STORE.appUrl).hostname);
  } catch {
    return false;
  }
}

/** The store as a licensed pharmacy, plus the site with its search box. Shown on the home page. */
export function storeGraph(s: Settings) {
  const org = abs("/#pharmacy");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Pharmacy", "OnlineStore"],
        "@id": org,
        name: s.storeName,
        url: abs("/"),
        logo: abs("/brand/logo.png"),
        image: abs("/brand/logo.png"),
        description: s.seoDescription,
        telephone: tel(s.phone),
        email: s.email,
        address: { "@type": "PostalAddress", streetAddress: s.address, addressCountry: "KE" }, // from Admin → Settings
        areaServed: { "@type": "Country", name: "Kenya" },
        currenciesAccepted: "KES",
        paymentAccepted: "M-Pesa, Airtel Money, Visa, Mastercard",
        priceRange: "KES",
        sameAs: [s.facebookUrl, s.instagramUrl].filter(Boolean),
        contactPoint: [{ "@type": "ContactPoint", telephone: tel(s.phone), contactType: "customer service", areaServed: "KE", availableLanguage: ["English", "Swahili"] }],
        ...(s.ppbLicence ? { hasCredential: { "@type": "EducationalOccupationalCredential", credentialCategory: "Pharmacy licence", name: `Pharmacy and Poisons Board licence ${s.ppbLicence}`, recognizedBy: { "@type": "GovernmentOrganization", name: "Pharmacy and Poisons Board (Kenya)", url: "https://pharmacyboardkenya.org" } } } : {}),
      },
      ...(s.branch2Name
        ? [{
            "@type": "Pharmacy",
            "@id": abs("/#pharmacy-2"),
            name: s.branch2Name,
            url: abs("/contact"),
            ...(s.branch2Phone ? { telephone: tel(s.branch2Phone).replace(/^0/, "+254") } : {}),
            address: { "@type": "PostalAddress", streetAddress: s.branch2Address, addressCountry: "KE" },
            ...(s.branch2MapUrl ? { hasMap: s.branch2MapUrl } : {}),
            parentOrganization: { "@id": org },
          }]
        : []),
      {
        "@type": "WebSite",
        "@id": abs("/#website"),
        name: s.storeName,
        url: abs("/"),
        inLanguage: "en-KE",
        publisher: { "@id": org },
        potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${abs("/search")}?q={search_term_string}` }, "query-input": "required name=search_term_string" },
      },
    ],
  };
}

/** The "Home › Category › Product" trail, so results show the path instead of a bare address. */
export function breadcrumbGraph(items: { name: string; href?: string }[], currentPath?: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      ...(c.href ? { item: abs(c.href) } : currentPath ? { item: abs(currentPath) } : {}),
    })),
  };
}

/** Questions and answers from Admin → Content → FAQ (answers as plain text). */
export function faqGraph(rows: { title: string; content: string }[]) {
  const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: rows.map((r) => ({ "@type": "Question", name: r.title, acceptedAnswer: { "@type": "Answer", text: text(r.content) } })),
  };
}
