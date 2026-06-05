"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup";

export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const isSignup = mode === "signup";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;

    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    const supabase = createClient();

    try {
      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;

        // With email confirmation disabled we get a session immediately.
        if (!data.session) {
          toast.info("Almost there", {
            description: "Check your email to confirm your account, then log in.",
          });
          setMode("login");
          return;
        }
        toast.success("Welcome to MacroBrain!", {
          description: "Let's set up your goals.",
        });
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        toast.success("Welcome back!");
      }

      // Server components re-read the new session cookie; routing logic on "/"
      // sends the user to onboarding or the dashboard as appropriate.
      router.replace("/");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Something went wrong.";
      toast.error(isSignup ? "Sign up failed" : "Login failed", {
        description: message,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass w-full max-w-md rounded-3xl p-8 shadow-2xl shadow-black/40">
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand/10 ring-1 ring-brand/30">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="MacroBrain" className="h-10 w-10" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {isSignup ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {isSignup
            ? "Start tracking your macros in seconds."
            : "Log in to continue your progress."}
        </p>
      </div>

      {/* Mode toggle */}
      <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-card-border bg-black/20 p-1 text-sm font-medium">
        {(["login", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-lg px-4 py-2 transition-colors ${
              mode === m
                ? "bg-brand text-black"
                : "text-muted hover:text-foreground"
            }`}
          >
            {m === "login" ? "Log in" : "Sign up"}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm text-muted">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-card-border bg-black/20 px-4 py-3 text-sm outline-none transition-colors placeholder:text-muted/60 focus:border-brand/60 focus:ring-2 focus:ring-brand/20"
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm text-muted">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-xl border border-card-border bg-black/20 px-4 py-3 text-sm outline-none transition-colors placeholder:text-muted/60 focus:border-brand/60 focus:ring-2 focus:ring-brand/20"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-black transition-colors hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-black/30 border-t-black" />
          )}
          {isSignup ? "Create account" : "Log in"}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-muted">
        {isSignup ? "Already have an account? " : "New to MacroBrain? "}
        <button
          type="button"
          onClick={() => setMode(isSignup ? "login" : "signup")}
          className="font-medium text-brand hover:underline"
        >
          {isSignup ? "Log in" : "Create one"}
        </button>
      </p>
    </div>
  );
}
