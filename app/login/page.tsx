import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { getSessionFirm } from "@/lib/backend-client";

export default async function LoginPage() {
  const firm = await getSessionFirm();

  if (firm) {
    redirect("/");
  }

  return (
    <main className="min-h-screen bg-surface px-5 py-10">
      <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-5xl items-center gap-8 md:grid-cols-[1.1fr_0.9fr]">
        <section>
          <p className="metric-label mb-3">Snaptrude onboarding copilot</p>
          <h1 className="max-w-2xl text-4xl font-semibold tracking-normal text-ink md:text-5xl">
            Turn firm knowledge into Snaptrude-ready workflows.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-slate-600">
            An OpenAI-compatible onboarding layer for customer success teams, BIM managers, and pilot
            design teams: upload RFPs and standards, retrieve firm memory, generate program
            templates, QA reports, training demos, and pilot analytics.
          </p>
        </section>
        <LoginForm />
      </div>
    </main>
  );
}
