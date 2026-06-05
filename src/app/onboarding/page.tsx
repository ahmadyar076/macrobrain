import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OnboardingFlow } from "@/components/onboarding-flow";

export const metadata = {
  title: "Set up your goals",
};

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("goal_type")
    .eq("id", user.id)
    .single();

  // Onboarding already complete → go to the app.
  if (profile?.goal_type) redirect("/");

  return (
    <main className="bg-aurora flex flex-1 flex-col items-center justify-center px-6 py-12">
      <div className="mb-6 text-center">
        <h1 className="text-lg font-semibold tracking-tight">
          Welcome to MacroBrain
        </h1>
        <p className="text-sm text-muted">Let&apos;s personalize your plan.</p>
      </div>
      <OnboardingFlow />
    </main>
  );
}
