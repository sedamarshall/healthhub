import { requireStaff } from "@/lib/auth";
import { ConditionEditor } from "../ConditionEditor";

export const metadata = { title: "Create Condition" };

export default async function NewCondition() {
  await requireStaff(["admin"]);
  return <ConditionEditor />;
}
