import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { ConditionEditor } from "../ConditionEditor";

export const metadata = { title: "Edit Condition" };

export default async function EditCondition({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["admin"]);
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  return <ConditionEditor id={id} />;
}
