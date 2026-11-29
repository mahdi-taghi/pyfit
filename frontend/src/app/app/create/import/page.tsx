import { redirect } from "next/navigation";
import ImportPlan from "./ImportPlan";

export default function ImportPage() {
  if (process.env.NEXT_PUBLIC_PLAN_IMPORT !== "true") redirect("/app/create");
  return <ImportPlan />;
}
