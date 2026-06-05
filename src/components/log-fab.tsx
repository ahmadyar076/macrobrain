import Link from "next/link";

/**
 * Floating Action Button for logging food. Sits above the bottom nav, anchored
 * to the right edge of the centered app column.
 */
export function LogFab() {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[5.5rem] z-40 mx-auto max-w-md px-5 pb-[env(safe-area-inset-bottom)]">
      <div className="flex justify-end">
        <Link
          href="/log"
          aria-label="Log food"
          className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-strong text-black shadow-lg shadow-brand/40 ring-1 ring-white/20 transition-transform duration-200 hover:scale-105 active:scale-95"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </Link>
      </div>
    </div>
  );
}
