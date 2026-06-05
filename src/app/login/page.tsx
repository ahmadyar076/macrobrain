import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AuthForm } from "@/components/auth-form";

export const metadata = {
  title: "Log in",
};

export default async function LoginPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Already authenticated → let the home route decide (onboarding vs. app).
  if (user) redirect("/");

  return (
    <main className="bg-aurora flex flex-1 flex-col items-center justify-center px-6 py-16">
      <AuthForm />
      <p className="mt-8 text-xs text-muted">
        Macro &amp; calorie tracking for body recomposition.
      </p>
    </main>
  );
}
