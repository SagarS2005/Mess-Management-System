import { useState } from "react";
import {
  ArrowRight,
  CalendarCheck,
  Coffee,
  Cookie,
  Eye,
  EyeOff,
  Moon,
  QrCode,
  Receipt,
  Scale,
  Sun
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../api/client";
import { Brand, ThemeToggle } from "../components/AppShell";
import { Badge, Button, Dialog, Field } from "../components/ui";
import { MEALS } from "../lib/meals";

const FEATURES = [
  [CalendarCheck, "Skip before the cutoff", "Opt in or out of any meal in one tap so the kitchen prepares the right quantity."],
  [QrCode, "Contactless QR pass", "Scan once per meal at the counter. Expired or duplicate passes are blocked automatically."],
  [Scale, "Zero-waste analytics", "Kitchen staff track live head-counts, demand forecasts, and leftover trends."],
  [Receipt, "Fair monthly billing", "Bills count only attended meals and deduct warden-approved leave days."]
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
        {error && <p role="alert" className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{error}</p>}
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

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 md:px-8">
      <header className="flex items-center justify-between py-5">
        <Brand />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="secondary" onClick={() => setAuth("login")}>Sign in</Button>
        </div>
      </header>

      <main className="flex-1 py-8 sm:py-14">
        <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <Badge tone="good" dot>Smart College Mess Portal</Badge>
            <h1 className="mt-4 text-4xl leading-[1.1] font-extrabold tracking-tight sm:text-5xl">
              Your hostel mess, without the queue or the guesswork.
            </h1>
            <p className="mt-4 max-w-prose text-base text-muted">
              Check daily menus, skip or confirm meals in one tap, check in with a dynamic QR pass, and track transparent monthly billing with automatic leave rebates.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button className="px-6" onClick={() => setAuth("register")}>
                Create student account <ArrowRight aria-hidden className="size-4" />
              </Button>
              <Button variant="secondary" className="px-5" onClick={() => setAuth("login")}>
                Staff &amp; Student sign in
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
              <div>
                <h2 className="font-bold tracking-tight">Daily Meal Schedule</h2>
                <p className="text-xs text-muted">Resets fresh every day at 12:00 AM IST</p>
              </div>
              <Badge tone="neutral">IST</Badge>
            </div>
            <dl className="mt-1 divide-y divide-line">
              {MEALS.map((m) => {
                const Icon = MEAL_ICON[m.id];
                return (
                  <div key={m.id} className="flex items-center justify-between gap-3 py-3.5">
                    <dt className="flex items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                        <Icon aria-hidden className="size-4" />
                      </span>
                      <span>
                        <span className="block text-sm font-semibold">{m.label}</span>
                        <span className="block text-xs text-muted">Served {m.window}</span>
                      </span>
                    </dt>
                    <dd className="text-right">
                      <span className="block text-xs text-muted">Cutoff</span>
                      <span className="text-sm font-bold tabular-nums">{m.closes}</span>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>

        <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(([Icon, title, text]) => (
            <li key={title} className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
              <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                <Icon aria-hidden className="size-5" />
              </span>
              <h2 className="mt-4 font-bold tracking-tight">{title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-5 text-xs text-muted">
        <span>Smart College Mess Management Platform</span>
        <span>Contactless Dining · Fair Billing · Zero Waste</span>
      </footer>
      {auth && <AuthDialog mode={auth} onClose={() => setAuth(null)} />}
    </div>
  );
}
