import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { WeekBarChart, type DayBar } from "@/components/week-bar-chart";
import type { FoodLog, Profile } from "@/types/database";

export const metadata = {
  title: "History",
};

const DAYS = 7;

const MEAL_DOT: Record<string, string> = {
  breakfast: "var(--carbs)",
  lunch: "var(--brand)",
  dinner: "var(--protein)",
  snack: "var(--fat)",
};

type Totals = { calories: number; protein: number; carbs: number; fat: number };

const emptyTotals = (): Totals => ({ calories: 0, protein: 0, carbs: 0, fat: 0 });
const dateKey = (d: Date) =>
  `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

function dayLabel(d: Date, today: Date): string {
  const diff = Math.round((today.getTime() - d.getTime()) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

export default async function HistoryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profileData } = await supabase
    .from("profiles")
    .select("target_calories,target_protein,target_carbs,target_fat,goal_type")
    .eq("id", user.id)
    .single();
  const profile = profileData as Profile | null;
  if (!profile?.goal_type) redirect("/onboarding");

  // Window: last 7 calendar days (incl. today), server-local time.
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = new Date(startOfToday);
  start.setDate(start.getDate() - (DAYS - 1));
  const endOfToday = new Date(startOfToday);
  endOfToday.setDate(endOfToday.getDate() + 1);

  const { data: logData } = await supabase
    .from("food_logs")
    .select("id,food_name,calories,protein_g,carbs_g,fat_g,meal_type,consumed_at")
    .eq("user_id", user.id)
    .gte("consumed_at", start.toISOString())
    .lt("consumed_at", endOfToday.toISOString())
    .order("consumed_at", { ascending: false });
  const logs = (logData ?? []) as FoodLog[];

  // Build 7 day buckets (today first).
  const buckets = Array.from({ length: DAYS }, (_, i) => {
    const date = new Date(startOfToday);
    date.setDate(date.getDate() - i);
    return {
      date,
      key: dateKey(date),
      totals: emptyTotals(),
      logs: [] as FoodLog[],
    };
  });
  const byKey = new Map(buckets.map((b) => [b.key, b]));

  for (const log of logs) {
    const bucket = byKey.get(dateKey(new Date(log.consumed_at)));
    if (!bucket) continue;
    bucket.logs.push(log);
    bucket.totals.calories += Number(log.calories);
    bucket.totals.protein += Number(log.protein_g);
    bucket.totals.carbs += Number(log.carbs_g);
    bucket.totals.fat += Number(log.fat_g);
  }

  // Weekly averages over days that actually have logs.
  const loggedDays = buckets.filter((b) => b.logs.length > 0);
  const sum = loggedDays.reduce((acc, b) => {
    acc.calories += b.totals.calories;
    acc.protein += b.totals.protein;
    acc.carbs += b.totals.carbs;
    acc.fat += b.totals.fat;
    return acc;
  }, emptyTotals());
  const n = loggedDays.length || 1;
  const avg = {
    calories: Math.round(sum.calories / n),
    protein: Math.round(sum.protein / n),
    carbs: Math.round(sum.carbs / n),
    fat: Math.round(sum.fat / n),
  };

  // Chart data oldest → newest (left → right).
  const chart: DayBar[] = [...buckets]
    .reverse()
    .map((b) => ({
      label: b.date.toLocaleDateString(undefined, { weekday: "short" }),
      calories: Math.round(b.totals.calories),
      isToday: b.key === dateKey(startOfToday),
    }));

  const target = profile.target_calories ?? 0;
  const hasData = loggedDays.length > 0;

  return (
    <main className="flex flex-1 flex-col items-center px-5 pb-28 pt-8 sm:pt-12">
      <div className="w-full max-w-md">
        {/* Header */}
        <header className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">History</h1>
          <p className="text-xs text-muted">Last 7 days · trends &amp; averages</p>
        </header>

        {!hasData ? (
          <Link
            href="/log"
            className="glass block rounded-3xl p-8 text-center transition-colors hover:border-brand/40"
          >
            <p className="text-sm">No history yet</p>
            <p className="mt-1 text-xs text-muted">
              Log meals this week to see your trends here.
            </p>
          </Link>
        ) : (
          <>
            {/* Weekly aggregation */}
            <div className="relative">
              <div
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-2 h-44 w-72 -translate-x-1/2 rounded-full bg-brand/20 blur-[90px]"
              />
              <section className="glass relative rounded-[2rem] p-6 shadow-2xl shadow-black/50">
              <div className="mb-1 flex items-baseline justify-between">
                <h2 className="text-sm font-medium text-muted">Daily average</h2>
                <span className="text-xs text-muted">
                  {loggedDays.length} of {DAYS} days logged
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold tracking-tight">
                  {avg.calories.toLocaleString()}
                </span>
                <span className="text-sm text-muted">kcal / day</span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-3">
                <AvgStat label="Protein" value={avg.protein} color="text-protein" />
                <AvgStat label="Carbs" value={avg.carbs} color="text-carbs" />
                <AvgStat label="Fat" value={avg.fat} color="text-fat" />
              </div>

              <div className="mt-6">
                <WeekBarChart data={chart} target={target} />
              </div>
              </section>
            </div>

            {/* Timeline */}
            <h2 className="mb-2 mt-6 px-1 text-sm font-medium text-muted">
              Timeline
            </h2>
            <div className="space-y-4">
              {buckets
                .filter((b) => b.logs.length > 0)
                .map((b) => (
                  <section key={b.key} className="glass rounded-3xl p-5">
                    <div className="mb-3 flex items-baseline justify-between">
                      <h3 className="text-sm font-semibold">
                        {dayLabel(b.date, startOfToday)}
                      </h3>
                      <span className="text-xs tabular-nums text-muted">
                        {Math.round(b.totals.calories).toLocaleString()} kcal
                      </span>
                    </div>
                    <ul className="divide-y divide-white/10">
                      {b.logs.map((log) => (
                        <li key={log.id} className="flex items-center gap-3 py-2.5">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              background: MEAL_DOT[log.meal_type] ?? "var(--brand)",
                              boxShadow: `0 0 8px ${MEAL_DOT[log.meal_type] ?? "var(--brand)"}88`,
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm">{log.food_name}</p>
                            <p className="text-xs capitalize text-muted">
                              {log.meal_type} ·{" "}
                              {new Date(log.consumed_at).toLocaleTimeString(
                                undefined,
                                { hour: "numeric", minute: "2-digit" },
                              )}
                            </p>
                          </div>
                          <span className="shrink-0 text-sm font-medium tabular-nums">
                            {Math.round(Number(log.calories))} kcal
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function AvgStat({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-center">
      <div className={`text-lg font-bold ${color}`}>
        {value}
        <span className="text-xs font-medium text-muted">g</span>
      </div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}
