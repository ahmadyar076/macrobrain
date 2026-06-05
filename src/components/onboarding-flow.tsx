"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { calculateTargets } from "@/lib/nutrition";
import type { GoalType, Sex } from "@/types/database";

const GOALS: { value: GoalType; label: string; blurb: string; emoji: string }[] =
  [
    {
      value: "fat_loss",
      label: "Fat Loss",
      blurb: "Lean down while keeping muscle. Calorie deficit, high protein.",
      emoji: "🔥",
    },
    {
      value: "muscle_building",
      label: "Muscle Gain",
      blurb: "Build size and strength. Slight surplus, protein-forward.",
      emoji: "💪",
    },
  ];

const TOTAL_STEPS = 3;

export function OnboardingFlow() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [goal, setGoal] = useState<GoalType | null>(null);
  const [sex, setSex] = useState<Sex | null>(null);
  const [age, setAge] = useState("");
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");

  const parsed = useMemo(
    () => ({
      age: Number(age),
      weightKg: Number(weight),
      heightCm: Number(height),
    }),
    [age, weight, height],
  );

  const metricsValid =
    sex !== null &&
    Number.isFinite(parsed.age) &&
    parsed.age >= 13 &&
    parsed.age <= 120 &&
    Number.isFinite(parsed.weightKg) &&
    parsed.weightKg >= 20 &&
    parsed.weightKg <= 400 &&
    Number.isFinite(parsed.heightCm) &&
    parsed.heightCm >= 100 &&
    parsed.heightCm <= 250;

  const targets = useMemo(() => {
    if (!goal || !sex || !metricsValid) return null;
    return calculateTargets({
      goal,
      sex,
      age: parsed.age,
      weightKg: parsed.weightKg,
      heightCm: parsed.heightCm,
    });
  }, [goal, sex, metricsValid, parsed]);

  function next() {
    if (step === 0 && !goal) {
      toast.error("Pick a goal to continue.");
      return;
    }
    if (step === 1 && !metricsValid) {
      toast.error("Please enter valid metrics.", {
        description: "Age 13–120, weight 20–400 kg, height 100–250 cm.",
      });
      return;
    }
    setStep((s) => Math.min(s + 1, TOTAL_STEPS - 1));
  }

  function back() {
    setStep((s) => Math.max(s - 1, 0));
  }

  async function finish() {
    if (saving) return;
    if (!goal || !sex || !targets) {
      toast.error("Something's missing — please review your inputs.");
      return;
    }

    setSaving(true);
    const supabase = createClient();

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw userError ?? new Error("Not signed in.");

      const { error } = await supabase
        .from("profiles")
        .update({
          goal_type: goal,
          sex,
          age: parsed.age,
          weight_kg: parsed.weightKg,
          height_cm: parsed.heightCm,
          ...targets,
        })
        .eq("id", user.id);

      if (error) throw error;

      toast.success("You're all set!", {
        description: "Your personalized targets are ready.",
      });
      router.replace("/");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not save your profile.";
      toast.error("Save failed", { description: message });
      setSaving(false);
    }
  }

  return (
    <div className="glass w-full max-w-md rounded-3xl p-7 shadow-2xl shadow-black/40">
      {/* Progress */}
      <div className="mb-7">
        <div className="mb-2 flex items-center justify-between text-xs text-muted">
          <span>
            Step {step + 1} of {TOTAL_STEPS}
          </span>
          <span>{Math.round(((step + 1) / TOTAL_STEPS) * 100)}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/30">
          <div
            className="h-full rounded-full bg-brand transition-all duration-500 ease-out"
            style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
          />
        </div>
      </div>

      {/* Step 0 — Goal */}
      {step === 0 && (
        <div key="goal" className="animate-step">
          <h2 className="text-xl font-semibold tracking-tight">
            What&apos;s your goal?
          </h2>
          <p className="mt-1 text-sm text-muted">
            We&apos;ll tailor your calories and macros around it.
          </p>
          <div className="mt-5 space-y-3">
            {GOALS.map((g) => (
              <button
                key={g.value}
                type="button"
                onClick={() => setGoal(g.value)}
                className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                  goal === g.value
                    ? "border-brand bg-brand/10 ring-1 ring-brand/40"
                    : "border-card-border bg-black/20 hover:border-card-border/80 hover:bg-black/30"
                }`}
              >
                <span className="text-2xl">{g.emoji}</span>
                <span>
                  <span className="block font-medium">{g.label}</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {g.blurb}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step 1 — Metrics */}
      {step === 1 && (
        <div key="metrics" className="animate-step">
          <h2 className="text-xl font-semibold tracking-tight">Your metrics</h2>
          <p className="mt-1 text-sm text-muted">
            Used to calculate your daily targets.
          </p>

          <div className="mt-5 space-y-4">
            <div>
              <span className="mb-1.5 block text-sm text-muted">Sex</span>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-card-border bg-black/20 p-1 text-sm font-medium">
                {(["male", "female"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSex(s)}
                    className={`rounded-lg px-4 py-2 capitalize transition-colors ${
                      sex === s
                        ? "bg-brand text-black"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <Field
              id="age"
              label="Age"
              suffix="years"
              value={age}
              onChange={setAge}
              placeholder="28"
            />
            <Field
              id="weight"
              label="Weight"
              suffix="kg"
              value={weight}
              onChange={setWeight}
              placeholder="75"
            />
            <Field
              id="height"
              label="Height"
              suffix="cm"
              value={height}
              onChange={setHeight}
              placeholder="178"
            />
          </div>
        </div>
      )}

      {/* Step 2 — Review */}
      {step === 2 && (
        <div key="review" className="animate-step">
          <h2 className="text-xl font-semibold tracking-tight">
            Your daily targets
          </h2>
          <p className="mt-1 text-sm text-muted">
            Calculated for{" "}
            <span className="text-foreground">
              {goal === "fat_loss" ? "fat loss" : "muscle gain"}
            </span>
            . You can fine-tune these later.
          </p>

          {targets && (
            <div className="mt-5 space-y-3">
              <div className="rounded-2xl border border-card-border bg-black/20 p-5 text-center">
                <div className="text-4xl font-bold tracking-tight">
                  {targets.target_calories.toLocaleString()}
                </div>
                <div className="mt-1 text-xs uppercase tracking-wide text-muted">
                  kcal / day
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <MacroStat
                  label="Protein"
                  value={targets.target_protein}
                  color="text-protein"
                />
                <MacroStat
                  label="Carbs"
                  value={targets.target_carbs}
                  color="text-carbs"
                />
                <MacroStat
                  label="Fat"
                  value={targets.target_fat}
                  color="text-fat"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Nav */}
      <div className="mt-7 flex items-center gap-3">
        {step > 0 && (
          <button
            type="button"
            onClick={back}
            disabled={saving}
            className="rounded-xl border border-card-border bg-black/20 px-5 py-3 text-sm font-medium text-muted transition-colors hover:text-foreground disabled:opacity-60"
          >
            Back
          </button>
        )}
        {step < TOTAL_STEPS - 1 ? (
          <button
            type="button"
            onClick={next}
            className="flex-1 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-black transition-colors hover:bg-brand-strong"
          >
            Continue
          </button>
        ) : (
          <button
            type="button"
            onClick={finish}
            disabled={saving || !targets}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-black transition-colors hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-black/30 border-t-black" />
            )}
            Finish setup
          </button>
        )}
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  suffix,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  suffix: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm text-muted">
        {label}
      </label>
      <div className="flex items-center rounded-xl border border-card-border bg-black/20 px-4 transition-colors focus-within:border-brand/60 focus-within:ring-2 focus-within:ring-brand/20">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-muted/60 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <span className="ml-2 shrink-0 text-xs text-muted">{suffix}</span>
      </div>
    </div>
  );
}

function MacroStat({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-card-border bg-black/20 p-4 text-center">
      <div className={`text-2xl font-bold tracking-tight ${color}`}>
        {value}
        <span className="text-sm font-medium text-muted">g</span>
      </div>
      <div className="mt-0.5 text-xs text-muted">{label}</div>
    </div>
  );
}
