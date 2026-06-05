import { BottomNav } from "@/components/bottom-nav";
import { LogFab } from "@/components/log-fab";

/**
 * Shell for the authenticated app screens (Home, History, Profile).
 * Renders the persistent native-style bottom navigation + Log FAB.
 */
export default function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      {children}
      <LogFab />
      <BottomNav />
    </>
  );
}
