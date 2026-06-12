"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LogIn } from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("pilot@snaptrude.test");
  const [password, setPassword] = useState("demo123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    setLoading(false);

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setError(payload.error ?? payload.detail ?? "Login failed.");
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-lg border border-line bg-white p-6 shadow-panel"
    >
      <div>
        <p className="metric-label">Demo workspace</p>
        <h2 className="mt-2 text-2xl font-semibold text-ink">Sign in</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Use the seeded architecture firm account to explore the onboarding pipeline.
        </p>
      </div>
      <label className="mt-6 block text-sm font-medium text-slate-700">
        Email
        <input
          className="mt-2 w-full rounded-md border border-line px-3 py-2 text-sm"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          type="email"
          autoComplete="email"
        />
      </label>
      <label className="mt-4 block text-sm font-medium text-slate-700">
        Password
        <input
          className="mt-2 w-full rounded-md border border-line px-3 py-2 text-sm"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          type="password"
          autoComplete="current-password"
        />
      </label>
      {error ? <p className="mt-4 text-sm text-tomato">{error}</p> : null}
      <button
        type="submit"
        disabled={loading}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
      >
        <LogIn className="h-4 w-4" aria-hidden="true" />
        {loading ? "Signing in" : "Sign in"}
      </button>
    </form>
  );
}
