import { useEffect, useRef, useState } from "react";
import { Navigate, Outlet } from "react-router";
import { Sidebar } from "../components/Sidebar";
import { MobileTopBar } from "../components/MobileTopBar";
import { useAuth } from "../hooks/useAuth";
import { useDrawerSwipe } from "../hooks/useDrawerSwipe";

export default function AppLayout() {
  // Sidebar drawer on small screens (< lg)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user } = useAuth();

  // Phones/tablets: swipe right opens the drawer, swipe left closes it
  const navRef = useRef<HTMLElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  useDrawerSwipe({
    open: drawerOpen,
    onOpen: () => setDrawerOpen(true),
    onClose: () => setDrawerOpen(false),
    drawerRef: navRef,
    backdropRef,
  });

  // While the drawer is open the page behind it does not scroll. When it closes (Esc, backdrop, a link, a swipe),
  // focus goes back to the menu button if it was inside the drawer, so keyboard users don't lose their place.
  useEffect(() => {
    if (!drawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const nav = navRef.current;
    const menuButton = menuButtonRef.current;

    return () => {
      document.body.style.overflow = previousOverflow;
      if (nav?.contains(document.activeElement) || document.activeElement === document.body) menuButton?.focus();
    };
  }, [drawerOpen]);

  // Logged in without a family: choose or create one first.
  if (user && user.group === null) return <Navigate to="/onboarding" replace />;

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* First Tab stop: keyboard users jump past the menu. Visible only while focused. */}
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:z-999 focus:top-3 focus:left-3 focus:px-4 focus:py-2 focus:rounded-full focus:bg-brand focus:text-brand-cream focus:text-sm focus:font-[600] focus:outline-2 focus:outline-offset-2 focus:outline-brand"
      >
        Pular para o conteúdo
      </a>

      <Sidebar open={drawerOpen} onClose={() => setDrawerOpen(false)} navRef={navRef} backdropRef={backdropRef} />

      <div className="flex flex-col flex-1 min-w-0 lg:ml-70">
        <MobileTopBar onMenuClick={() => setDrawerOpen(true)} menuButtonRef={menuButtonRef} drawerOpen={drawerOpen} />

        <main id="conteudo" tabIndex={-1} className="flex-1 min-w-0 px-4 pt-4 pb-24 md:px-8 lg:px-12 lg:pb-8 xl:px-12 2xl:px-36 xl:pt-8 outline-none">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
