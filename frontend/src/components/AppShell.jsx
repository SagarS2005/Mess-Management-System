import { LogOut, Moon, Sun, Utensils } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { titleCase } from "../lib/format";
import { Button } from "./ui";

export function Brand({ inverted = false }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-lg bg-brand text-on-brand shadow-xs">
        <Utensils aria-hidden className="size-[18px]" />
      </span>
      <span className="leading-tight">
        <span className={`block font-display text-[16px] font-bold tracking-tight ${inverted ? "text-nav-ink" : "text-ink"}`}>
          SmartMess
        </span>
        <span className={`block text-[11px] font-medium ${inverted ? "text-nav-muted" : "text-muted"}`}>
          Campus Dining
        </span>
      </span>
    </span>
  );
}

export function ThemeToggle({ inverted = false }) {
  const { isDark, toggleTheme } = useTheme();
  const Icon = isDark ? Sun : Moon;
  return (
    <Button
      variant="ghost"
      className={`w-10 !px-0 ${inverted ? "text-nav-muted hover:bg-nav-surface hover:text-nav-ink" : ""}`}
      onClick={toggleTheme}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      aria-label={isDark ? "Use light theme" : "Use dark theme"}
    >
      <Icon aria-hidden className="size-[18px]" />
    </Button>
  );
}

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "U";
}

/** Signature midnight-indigo sidebar on desktop, matching top bar + tab rail on phones. */
export default function AppShell({ pages, activeId, children }) {
  const { user, logout } = useAuth();
  const who = [titleCase(user.role), user.roomNo ? `Room ${user.roomNo}` : null].filter(Boolean).join(", ");
  const initials = getInitials(user.name);

  const links = (mobile) =>
    pages.map(({ id, label, icon: Icon }) => {
      const active = id === activeId;
      return (
        <a
          key={id}
          href={`#/${id}`}
          aria-current={active ? "page" : undefined}
          className={
            mobile
              ? `relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
                  active ? "font-bold text-brand" : "font-medium text-muted hover:text-ink"
                }`
              : `group relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-all ${
                  active
                    ? "bg-brand font-semibold text-on-brand shadow-xs"
                    : "font-medium text-nav-muted hover:bg-nav-surface hover:text-nav-ink"
                }`
          }
        >
          {active && mobile && (
            <span aria-hidden className="absolute top-0 h-0.5 w-9 rounded-full bg-brand" />
          )}
          <Icon
            aria-hidden
            className={`size-[18px] ${
              mobile
                ? active ? "text-brand" : "text-muted"
                : active ? "text-on-brand" : "text-nav-muted group-hover:text-nav-ink"
            }`}
          />
          <span>{label}</span>
        </a>
      );
    });

  return (
    <div className="min-h-dvh md:pl-64">
      <a
        href="#main"
        onClick={(e) => { e.preventDefault(); document.getElementById("main").focus(); }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:p-3"
      >
        Skip to content
      </a>

      {/* Signature Midnight Indigo Sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-nav-line bg-nav-bg p-4 text-nav-ink md:flex">
        <div className="px-1 py-1.5">
          <Brand inverted />
        </div>

        <p className="mt-8 mb-2 px-3 text-xs font-medium text-nav-muted">
          {titleCase(user.role)} portal
        </p>
        <nav aria-label="Main" className="flex flex-col gap-1">{links(false)}</nav>

        <div className="mt-auto rounded-xl border border-nav-line bg-nav-surface p-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden
              className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand text-xs font-bold text-on-brand"
            >
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-nav-ink">{user.name}</p>
              <p className="truncate text-xs text-nav-muted">{who}</p>
            </div>
          </div>
          <div className="mt-3 flex gap-2 border-t border-nav-line pt-2.5">
            <ThemeToggle inverted />
            <Button
              variant="ghost"
              className="flex-1 text-xs text-nav-muted hover:bg-nav-bg hover:text-nav-ink"
              onClick={logout}
            >
              <LogOut aria-hidden className="size-3.5" /> Sign out
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile Midnight Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-nav-line bg-nav-bg px-4 py-2.5 text-nav-ink md:hidden">
        <Brand inverted />
        <div className="flex items-center gap-1">
          <ThemeToggle inverted />
          <Button
            variant="ghost"
            className="w-10 !px-0 text-nav-muted hover:bg-nav-surface hover:text-nav-ink"
            onClick={logout}
            aria-label="Sign out"
          >
            <LogOut aria-hidden className="size-[18px]" />
          </Button>
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-4 pt-6 pb-28 outline-none md:px-9 md:pt-9 md:pb-12"
      >
        {children}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        {links(true)}
      </nav>
    </div>
  );
}
