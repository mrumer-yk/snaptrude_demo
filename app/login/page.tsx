import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { getCurrentRestaurant } from "@/lib/auth";

export default async function LoginPage() {
  const restaurant = await getCurrentRestaurant();

  if (restaurant) {
    redirect("/");
  }

  return (
    <main className="min-h-screen bg-surface px-5 py-10">
      <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-5xl items-center gap-8 md:grid-cols-[1.1fr_0.9fr]">
        <section>
          <p className="metric-label mb-3">Restaurant agentic AI stack</p>
          <h1 className="max-w-2xl text-4xl font-semibold tracking-normal text-ink md:text-5xl">
            Local creator campaigns with memory, approvals, and ROI clarity.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-slate-600">
            LocalBite Agents gives restaurants a Gemini-powered command center for campaign
            planning, creator matching, outreach drafts, scheduling proposals, and performance
            analysis.
          </p>
        </section>
        <LoginForm />
      </div>
    </main>
  );
}
