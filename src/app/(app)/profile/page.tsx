import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/sign-out-button";
import type { Profile } from "@/types/database";

export const metadata = {
  title: "Profile",
};

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  const profile = data as Profile | null;
  if (!profile?.goal_type) redirect("/onboarding");

  const goalLabel =
    profile.goal_type === "fat_loss" ? "Fat Loss" : "Muscle Gain";
  const initial = (user.email?.[0] ?? "U").toUpperCase();

  const targets = [
    { label: "Calories", value: profile.target_calories, unit: "kcal" },
    { label: "Protein", value: profile.target_protein, unit: "g", color: "text-protein" },
    { label: "Carbs", value: profile.target_carbs, unit: "g", color: "text-carbs" },
    { label: "Fat", value: profile.target_fat, unit: "g", color: "text-fat" },
  ];

  const metrics = [
    { label: "Weight", value: profile.weight_kg, unit: "kg" },
    { label: "Height", value: profile.height_cm, unit: "cm" },
    { label: "Age", value: profile.age, unit: "yrs" },
    {
      label: "Sex",
      value: profile.sex ? profile.sex[0].toUpperCase() + profile.sex.slice(1) : null,
      unit: "",
    },
  ];

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-28 pt-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-xs text-muted">Your account &amp; plan</p>
      </header>

      {/* Identity */}
      <section className="glass flex items-center gap-4 rounded-3xl p-5 shadow-2xl shadow-black/40">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand/40 to-brand-strong/20 text-lg font-bold text-brand ring-1 ring-white/10">
          {initial}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{user.email}</p>
          <span className="mt-1 inline-block rounded-full border border-white/10 bg-brand/10 px-3 py-0.5 text-xs font-medium text-brand">
            {goalLabel}
          </span>
        </div>
      </section>

      {/* Targets */}
      <h2 className="mb-2 mt-6 px-1 text-sm font-medium text-muted">
        Daily targets
      </h2>
      <section className="glass grid grid-cols-2 gap-3 rounded-3xl p-5">
        {targets.map((t) => (
          <div
            key={t.label}
            className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
          >
            <p className="text-xs text-muted">{t.label}</p>
            <p className={`mt-0.5 text-xl font-bold ${t.color ?? ""}`}>
              {t.value?.toLocaleString() ?? "—"}
              <span className="ml-1 text-xs font-normal text-muted">
                {t.unit}
              </span>
            </p>
          </div>
        ))}
      </section>

      {/* Metrics */}
      <h2 className="mb-2 mt-6 px-1 text-sm font-medium text-muted">
        Your metrics
      </h2>
      <section className="glass grid grid-cols-2 gap-3 rounded-3xl p-5">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
          >
            <p className="text-xs text-muted">{m.label}</p>
            <p className="mt-0.5 text-xl font-bold">
              {m.value ?? "—"}
              {m.unit && (
                <span className="ml-1 text-xs font-normal text-muted">
                  {m.unit}
                </span>
              )}
            </p>
          </div>
        ))}
      </section>

      <div className="mt-8 flex justify-center">
        <SignOutButton />
      </div>
    </main>
  );
}
