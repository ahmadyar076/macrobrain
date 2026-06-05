import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProgressRing } from "@/components/progress-ring";
import { MacroBar } from "@/components/macro-bar";
import type { FoodLog, Profile } from "@/types/database";

const MEAL_DOT: Record<string, string> = {
  breakfast: "var(--carbs)",
  lunch: "var(--brand)",
  dinner: "var(--protein)",
  snack: "var(--fat)",
};

export default async function Dashboard() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profileData } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  const profile = profileData as Profile | null;
  if (!profile?.goal_type) redirect("/onboarding");

  // Today's window (server-local day).
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(startOfDay);
  endOfDay.setDate(endOfDay.getDate() + 1);

  const { data: logData } = await supabase
    .from("food_logs")
    .select("id,food_name,calories,protein_g,carbs_g,fat_g,meal_type,consumed_at")
    .eq("user_id", user.id)
    .gte("consumed_at", startOfDay.toISOString())
    .lt("consumed_at", endOfDay.toISOString())
    .order("consumed_at", { ascending: false });
  const logs = (logData ?? []) as FoodLog[];

  const consumed = logs.reduce(
    (acc, l) => ({
      calories: acc.calories + Number(l.calories),
      protein: acc.protein + Number(l.protein_g),
      carbs: acc.carbs + Number(l.carbs_g),
      fat: acc.fat + Number(l.fat_g),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );

  const targets = {
    calories: profile.target_calories ?? 0,
    protein: profile.target_protein ?? 0,
    carbs: profile.target_carbs ?? 0,
    fat: profile.target_fat ?? 0,
  };

  const kcalConsumed = Math.round(consumed.calories);
  const kcalRemaining = targets.calories - kcalConsumed;
  const isOver = kcalRemaining < 0;

  const greeting =
    now.getHours() < 12
      ? "Good morning"
      : now.getHours() < 18
        ? "Good afternoon"
        : "Good evening";
  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const goalLabel =
    profile.goal_type === "fat_loss" ? "Fat Loss" : "Muscle Gain";
  const initial = (user.email?.[0] ?? "U").toUpperCase();

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-28 pt-8">
      {/* Header */}
      <header className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted">{dateLabel}</p>
          <h1 className="text-2xl font-semibold tracking-tight">{greeting}</h1>
        </div>
        <Link
          href="/profile"
          aria-label="Profile"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-brand/30 to-brand-strong/20 text-sm font-semibold text-brand ring-1 ring-white/10 transition-transform hover:scale-105"
        >
          {initial}
        </Link>
      </header>

      {/* Hero: calories + macros */}
      <section className="relative">
        {/* glowing emerald gradient behind the card */}
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-4 h-64 w-64 -translate-x-1/2 rounded-full bg-brand/25 blur-[100px]"
        />

        <div className="glass relative overflow-hidden rounded-[2rem] p-7 shadow-2xl shadow-black/50">
          <div className="absolute right-5 top-5">
            <span className="rounded-full border border-white/10 bg-brand/10 px-3 py-1 text-[11px] font-medium text-brand">
              {goalLabel}
            </span>
          </div>

          <div className="flex flex-col items-center">
            <ProgressRing
              value={kcalConsumed}
              max={targets.calories}
              size={216}
              strokeWidth={18}
              color={isOver ? "var(--fat)" : "var(--brand)"}
            >
              <span
                className={`text-5xl font-bold tracking-tight ${
                  isOver ? "text-fat" : "text-foreground"
                }`}
              >
                {Math.abs(kcalRemaining).toLocaleString()}
              </span>
              <span className="mt-1 text-xs uppercase tracking-widest text-muted">
                kcal {isOver ? "over" : "left"}
              </span>
            </ProgressRing>

            <div className="mt-5 flex w-full items-center justify-around text-center">
              <div>
                <p className="text-lg font-semibold tabular-nums">
                  {kcalConsumed.toLocaleString()}
                </p>
                <p className="text-xs text-muted">consumed</p>
              </div>
              <div className="h-8 w-px bg-white/10" />
              <div>
                <p className="text-lg font-semibold tabular-nums">
                  {targets.calories.toLocaleString()}
                </p>
                <p className="text-xs text-muted">target</p>
              </div>
            </div>
          </div>

          <div className="my-6 h-px bg-white/10" />

          {/* Integrated macro bars */}
          <div className="space-y-4">
            <MacroBar
              label="Protein"
              value={Math.round(consumed.protein)}
              max={targets.protein}
              color="var(--protein)"
            />
            <MacroBar
              label="Carbs"
              value={Math.round(consumed.carbs)}
              max={targets.carbs}
              color="var(--carbs)"
            />
            <MacroBar
              label="Fat"
              value={Math.round(consumed.fat)}
              max={targets.fat}
              color="var(--fat)"
            />
          </div>
        </div>
      </section>

      {/* Today's meals */}
      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold">Today&apos;s meals</h2>
          {logs.length > 0 && (
            <span className="text-xs text-muted">
              {logs.length} {logs.length === 1 ? "item" : "items"}
            </span>
          )}
        </div>

        {logs.length === 0 ? (
          <Link
            href="/log"
            className="glass block rounded-3xl p-8 text-center transition-colors hover:border-brand/40"
          >
            <p className="text-sm">No meals logged yet</p>
            <p className="mt-1 text-xs text-muted">
              Tap the ＋ button to log your first meal.
            </p>
          </Link>
        ) : (
          <ul className="glass divide-y divide-white/10 overflow-hidden rounded-3xl">
            {logs.map((log) => (
              <li key={log.id} className="flex items-center gap-3 p-4">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{
                    background: MEAL_DOT[log.meal_type] ?? "var(--brand)",
                    boxShadow: `0 0 8px ${MEAL_DOT[log.meal_type] ?? "var(--brand)"}88`,
                  }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{log.food_name}</p>
                  <p className="text-xs capitalize text-muted">
                    {log.meal_type} ·{" "}
                    {new Date(log.consumed_at).toLocaleTimeString(undefined, {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-semibold tabular-nums">
                  {Math.round(Number(log.calories))}
                  <span className="ml-0.5 text-xs font-normal text-muted">
                    kcal
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
