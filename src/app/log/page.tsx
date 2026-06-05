import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FoodSearch } from "@/components/food-search";

export const metadata = {
  title: "Log food",
};

export default async function LogPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <main className="flex flex-1 flex-col items-center px-5 pb-16 pt-8 sm:pt-12">
      <div className="w-full max-w-md">
        <header className="mb-6 flex items-center gap-3">
          <Link
            href="/"
            aria-label="Back to dashboard"
            className="glass flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:text-foreground"
          >
            ←
          </Link>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Log food</h1>
            <p className="text-xs text-muted">
              Search, pick a serving, and add it to today.
            </p>
          </div>
        </header>
      </div>

      <FoodSearch />
    </main>
  );
}
