import { useState } from "react";
import {
  Coffee,
  Cookie,
  Eye,
  EyeOff,
  Moon,
  Sun
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../api/client";
import { Brand, ThemeToggle } from "../components/AppShell";
import { Badge, Button, Dialog, Field } from "../components/ui";
import { MEALS, useISTClock } from "../lib/meals";

const STEPS = [
  ["01", "Skip before cutoff", "Opt in or out of any meal in one tap so the kitchen cooks the right quantity."],
  ["02", "Scan at the counter", "Use your daily QR pass once per meal. Duplicate or expired codes are blocked."],
  ["03", "Track what is left", "Staff log live head-counts, demand forecasts, and daily leftover trends."],
  ["04", "Fair monthly billing", "Bills count attended meals and deduct warden-approved leave days automatically."]
];

const MEAL_ICON = {
  BREAKFAST: Coffee,
  LUNCH: Sun,
  SNACKS: Cookie,
  DINNER: Moon
};

function AuthDialog({ mode: initialMode, onClose }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ name: "", email: "", password: "", roomNo: "" });
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isLogin = mode === "login";
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await (isLogin ? login({ email: form.email, password: form.password }) : register(form));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Dialog title={isLogin ? "Sign in" : "Create student account"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {error && <p role="alert" className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{error}</p>}
        {!isLogin && (
          <Field label="Full name">{(id) => <input id={id} className="input" required minLength={2} autoComplete="name" placeholder="e.g. Aarav Sharma" {...bind("name")} />}</Field>
        )}
        <Field label="College email">{(id) => <input id={id} className="input" type="email" required autoComplete="email" placeholder="name@mess.edu" {...bind("email")} />}</Field>
        <Field label="Password" hint={isLogin ? undefined : "At least 8 characters"}>
          {(id) => (
            <div className="flex gap-2">
              <input id={id} className="input" type={show ? "text" : "password"} required minLength={isLogin ? 1 : 8} autoComplete={isLogin ? "current-password" : "new-password"} {...bind("password")} />
              <Button variant="secondary" className="w-11 shrink-0 !px-0" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
                {show ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
              </Button>
            </div>
          )}
        </Field>
        {!isLogin && (
          <Field label="Hostel room (optional)" hint="Staff accounts are provisioned by the mess admin.">
            {(id) => <input id={id} className="input" maxLength={20} placeholder="B-204" {...bind("roomNo")} />}
          </Field>
        )}
        <Button type="submit" busy={busy} className="w-full">{isLogin ? "Sign in" : "Create account"}</Button>
      </form>
      <Button variant="ghost" className="mt-2 w-full" onClick={() => { setMode(isLogin ? "register" : "login"); setError(""); }}>
        {isLogin ? "New student? Create an account" : "Already registered? Sign in"}
      </Button>
    </Dialog>
  );
}

export default function Landing() {
  const [auth, setAuth] = useState(null);
  const { minutes, resetIn } = useISTClock();

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Bold Midnight Indigo Top Bar */}
      <header className="border-b border-nav-line bg-nav-bg text-nav-ink">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 md:px-8">
          <Brand inverted />
          <div className="flex items-center gap-2">
            <ThemeToggle inverted />
            <Button
              variant="ghost"
              className="text-nav-ink hover:bg-nav-surface hover:text-nav-ink"
              onClick={() => setAuth("login")}
            >
              Sign in
            </Button>
            <Button className="hidden sm:inline-flex" onClick={() => setAuth("register")}>
              Join hostel mess
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:py-16 md:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-14">
          <div>
            <h1 className="font-display text-4xl leading-[1.04] font-extrabold tracking-[-0.03em] sm:text-[3.6rem]">
              Your hostel mess, without the queue or the guesswork.
            </h1>
            <p className="mt-5 max-w-[52ch] text-base leading-relaxed text-muted">
              Check daily menus, skip or confirm meals in one tap, scan in with a dynamic QR pass, and pay only for the meals you attend with automatic leave rebates.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button className="min-h-11 px-6 text-[15px]" onClick={() => setAuth("register")}>
                Create student account
              </Button>
              <Button variant="secondary" className="min-h-11 px-5 text-[15px]" onClick={() => setAuth("login")}>
                Staff and student sign in
              </Button>
            </div>
            <p className="mt-6 text-xs text-muted tabular-nums">
              Daily attendance resets in {resetIn} at 12:00 AM IST.
            </p>
          </div>

          {/* Signature Canteen Menu Board */}
          <section
            aria-label="Daily dining schedule"
            className="overflow-hidden rounded-2xl border border-nav-line bg-nav-bg text-nav-ink shadow-[var(--shadow-dialog)]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-nav-line bg-nav-surface px-6 py-4">
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight text-nav-ink">
                  Today's dining board
                </h2>
                <p className="text-xs text-nav-muted">Serving windows and cutoff times</p>
              </div>
              <span className="rounded-md bg-brand px-2.5 py-1 text-xs font-bold text-on-brand">
                IST
              </span>
            </div>

            <dl className="divide-y divide-nav-line px-6 py-2">
              {MEALS.map((m, i) => {
                const Icon = MEAL_ICON[m.id];
                const windowStart = i === 0 ? 7 * 60 + 30 : MEALS[i - 1].windowEnd;
                const serving = minutes >= windowStart && minutes < m.windowEnd;
                const ended = minutes >= m.windowEnd;
                return (
                  <div key={m.id} className="flex items-center justify-between gap-3 py-4">
                    <dt className="flex items-center gap-3.5">
                      <span
                        className={`grid size-10 shrink-0 place-items-center rounded-lg ${
                          serving
                            ? "bg-brand text-on-brand"
                            : "bg-nav-surface text-nav-muted"
                        }`}
                      >
                        <Icon aria-hidden className="size-4" />
                      </span>
                      <span>
                        <span className="flex items-center gap-2 text-sm font-semibold text-nav-ink">
                          {m.label}
                          {serving && <Badge tone="brand" dot>Serving</Badge>}
                        </span>
                        <span className="block text-xs text-nav-muted tabular-nums">
                          {m.window}
                        </span>
                      </span>
                    </dt>
                    <dd className="text-right">
                      <span className="block text-[11px] text-nav-muted">
                        {ended ? "Closed" : "Cutoff"}
                      </span>
                      <span className={`font-display text-base font-bold tabular-nums ${ended ? "text-nav-muted" : "text-nav-ink"}`}>
                        {m.closes}
                      </span>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        </div>

        {/* Ordered 4-step meal lifecycle strip */}
        <ol className="mt-16 grid gap-8 border-t border-line pt-10 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([num, title, text]) => (
            <li key={num}>
              <span className="font-display text-2xl font-extrabold tabular-nums text-brand">
                {num}
              </span>
              <h2 className="mt-2 font-display text-base font-bold tracking-tight">{title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-muted md:px-8">
          <span className="font-semibold text-ink">SmartMess Campus Dining</span>
          <span>Contactless check-in, fair billing, zero waste</span>
        </div>
      </footer>
      {auth && <AuthDialog mode={auth} onClose={() => setAuth(null)} />}
    </div>
  );
}
