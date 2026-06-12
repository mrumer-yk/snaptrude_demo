import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getDashboardData, getSessionFirm } from "@/lib/backend-client";

export default async function HomePage() {
  const firm = await getSessionFirm();

  if (!firm) {
    redirect("/login");
  }

  const data = await getDashboardData(firm.id);
  return <AppShell initialData={data} />;
}
