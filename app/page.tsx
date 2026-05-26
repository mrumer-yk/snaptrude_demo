import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getCurrentRestaurant } from "@/lib/auth";
import { getDashboardData } from "@/lib/dashboard-data";

export default async function HomePage() {
  const restaurant = await getCurrentRestaurant();

  if (!restaurant) {
    redirect("/login");
  }

  const data = await getDashboardData(restaurant.id);
  return <AppShell initialData={data} />;
}
