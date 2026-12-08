import type { Metadata } from "next";
import { getConditions } from "@/lib/conditions";
import { Breadcrumbs } from "@/components/Listing";
import { ConditionGrid } from "@/components/ConditionGrid";

export const metadata: Metadata = {
  title: "Shop by Health Condition",
  description: "Find medicines and health products by condition: pain, cough and cold, acid reflux, acne, eczema, sleep, joint care and more. Genuine products delivered across Kenya.",
  alternates: { canonical: "/conditions" },
};

export default async function ConditionsPage() {
  const conditions = await getConditions();
  return (
    <div className="container-x py-6 sm:py-8">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Shop by Condition" }]} />
      <header className="mx-auto mb-6 max-w-[620px] text-center">
        <h1 className="font-heading text-3xl font-bold text-ink sm:text-[44px] sm:leading-tight">Shop by Condition</h1>
        <p className="mt-3 text-[15px] text-muted">Choose what you need help with to see suitable products. Not sure what to pick? Our pharmacists are happy to advise.</p>
      </header>
      <ConditionGrid conditions={conditions} />
    </div>
  );
}
