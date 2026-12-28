import { useEffect, useId, useRef } from "react";
import { LoaderCircle, X } from "lucide-react";
import { titleCase } from "../lib/format";

const cx = (...c) => c.filter(Boolean).join(" ");

const VARIANTS = {
  primary: "bg-brand text-on-brand hover:bg-brand-hover shadow-xs",
  secondary: "border border-line bg-surface text-ink hover:bg-subtle hover:border-field/70",
  ghost: "text-muted hover:bg-subtle hover:text-ink",
  danger: "border border-danger/50 bg-surface text-danger hover:bg-danger-soft hover:border-danger/70",
  dangerSolid: "bg-danger text-white hover:opacity-90 shadow-xs"
};

export function Button({ variant = "primary", busy = false, className, children, disabled, ...props }) {
  return (
    <button
      type="button"
      className={cx(
        "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
        VARIANTS[variant],
        className
      )}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...props}
    >
      {busy && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Card({ title, description, action, className, children }) {
  return (
    <section
      className={cx(
        "min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5",
        className
      )}
    >
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-tight">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, description, children }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
      <div className="min-w-0">
        <h1 className="font-display text-3xl font-bold tracking-[-0.025em] sm:text-[2.1rem] sm:leading-tight">{title}</h1>
        {description && <p className="mt-1.5 max-w-[65ch] text-sm text-muted">{description}</p>}
      </div>
      {children}
    </div>
  );
}

/** Label + control. `children` receives the id so the label is always bound to its input. */
export function Field({ label, hint, className, children }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children(id)}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

const TONES = {
  good: "bg-accent-soft text-accent-ink",
  info: "bg-accent-soft text-accent-ink",
  brand: "bg-brand-soft text-brand-ink",
  warn: "bg-warn-soft text-warn-ink",
  bad: "bg-danger-soft text-danger",
  neutral: "bg-subtle text-muted"
};
const STATUS_TONE = {
  APPROVED: "good",
  RESOLVED: "good",
  PAID: "good",
  ATTENDED: "good",
  OPTED_IN: "good",
  PENDING: "warn",
  IN_PROGRESS: "warn",
  REJECTED: "bad",
  OPTED_OUT: "bad"
};

export function Badge({ tone, status, dot = false, className, children }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        TONES[tone ?? STATUS_TONE[status] ?? "neutral"],
        className
      )}
    >
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children ?? titleCase(status)}
    </span>
  );
}

export function Stat({ label, value, note, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-muted">{label}</p>
        {Icon && (
          <span className="grid size-7 place-items-center rounded-lg bg-subtle text-muted">
            <Icon aria-hidden className="size-4" />
          </span>
        )}
      </div>
      <p className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] tabular-nums sm:text-3xl">{value ?? "–"}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}

export function Segmented({ label, options, value, onChange }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex max-w-full overflow-x-auto rounded-lg border border-line bg-subtle p-1"
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={cx(
            "min-h-9 rounded-md px-3.5 text-sm font-semibold whitespace-nowrap transition-all",
            value === o.id ? "bg-nav-bg text-nav-ink shadow-xs" : "text-muted hover:text-ink"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line bg-surface/60 px-4 py-10 text-center">
      {Icon && (
        <span className="grid size-12 place-items-center rounded-xl bg-subtle text-muted">
          <Icon aria-hidden className="size-6" />
        </span>
      )}
      <p className="mt-1 font-semibold">{title}</p>
      {children && <div className="max-w-sm text-sm text-muted">{children}</div>}
    </div>
  );
}

/** One place for the loading / error / empty states of every request. */
export function Query({ query, empty, isEmpty, rows = 3, children }) {
  const { data, loading, error, reload } = query;
  if (loading) {
    return (
      <div role="status" aria-label="Loading" className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl border border-line bg-surface/80" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
        <span>{error}</span>
        <Button variant="secondary" onClick={reload}>Try again</Button>
      </div>
    );
  }
  if (empty && (isEmpty ? isEmpty(data) : !data || data.length === 0)) return empty;
  return children(data);
}

/** Native <dialog>: focus trapping, Escape and focus return come from the browser. */
export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="max-h-[90dvh] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-line bg-surface p-5 text-ink shadow-2xl"
    >
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-line pb-3">
        <h2 id={titleId} className="text-lg font-bold tracking-tight">{title}</h2>
        <Button variant="ghost" onClick={onClose} aria-label="Close" className="w-10 !px-0"><X aria-hidden className="size-5" /></Button>
      </div>
      {children}
    </dialog>
  );
}
