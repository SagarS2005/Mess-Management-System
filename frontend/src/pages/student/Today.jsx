import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Clock,
  Coffee,
  Cookie,
  Moon,
  Star,
  Sun,
  UtensilsCrossed,
  X
} from "lucide-react";
import api from "../../api/client";
import { useApi } from "../../api/useApi";
import { useToast } from "../../context/ToastContext";
import { Badge, Button, PageHeader, Query, Segmented } from "../../components/ui";
import { MEALS, istDate, useISTClock } from "../../lib/meals";
import { formatDate, titleCase } from "../../lib/format";

const MEAL_ICON = {
  BREAKFAST: Coffee,
  LUNCH: Sun,
  SNACKS: Cookie,
  DINNER: Moon
};

const MEAL_ACCENT = {
  BREAKFAST: "bg-warn-soft text-warn-ink",
  LUNCH: "bg-brand-soft text-brand-ink",
  SNACKS: "bg-accent-soft text-accent-ink",
  DINNER: "bg-nav-bg text-nav-ink"
};

const normalizeDish = (name = "") => name.trim().toLowerCase().replace(/\s+/g, " ");

function formatMinsLeft(mins) {
  if (mins <= 0) return "now";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function DishRow({ item, onRate }) {
  const isNonVeg = item.category === "NON_VEG";
  const roundedAvg = item.avgRating ? Math.round(item.avgRating) : 0;

  return (
    <li className="py-3 first:pt-1 last:pb-1">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              aria-hidden
              className={`grid size-4 shrink-0 place-items-center rounded-[4px] border ${
                isNonVeg ? "border-danger" : "border-veg"
              }`}
              title={titleCase(item.category)}
            >
              <span className={`size-1.5 rounded-full ${isNonVeg ? "bg-danger" : "bg-veg"}`} />
            </span>
            <span className="font-semibold leading-snug text-ink">{item.name}</span>
            {item.isSpecial && <Badge tone="warn">Special</Badge>}
          </div>
          <p className="mt-1 pl-6 text-xs text-muted">
            {[
              titleCase(item.category),
              item.calories && `${item.calories} kcal`,
              item.allergens?.filter(Boolean).length && `Contains ${item.allergens.join(", ")}`
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        <span className="shrink-0 rounded-lg bg-subtle px-2 py-0.5 text-xs font-semibold tabular-nums text-ink">
          {item.avgRating ? `${item.avgRating} ★` : "New"}
        </span>
      </div>

      {/* Compact inline star rating */}
      <div className="mt-2 flex items-center justify-between pl-6">
        <span className="text-[11px] text-muted">
          {item.ratingsCount > 0
            ? `${item.ratingsCount} rating${item.ratingsCount > 1 ? "s" : ""}`
            : "Tap to rate"}
        </span>
        <div className="flex items-center gap-0.5" role="group" aria-label={`Rate ${item.name}`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onRate(item, n)}
              aria-label={`Rate ${item.name} ${n} out of 5`}
              className="grid size-7 place-items-center rounded-md text-muted transition-colors hover:bg-warn-soft hover:text-warn-ink"
            >
              <Star
                aria-hidden
                className={`size-3.5 ${
                  n <= roundedAvg ? "fill-amber-400 text-amber-500" : ""
                }`}
              />
            </button>
          ))}
        </div>
      </div>
    </li>
  );
}

export default function Today() {
  const toast = useToast();
  const [day, setDay] = useState(0);
  const [pending, setPending] = useState(null);
  const { today, minutes, resetIn } = useISTClock(() => setDay(0));
  const date = day === 0 ? today : istDate(day);

  const menu = useApi(`/menu/daily?date=${date}`);
  const poll = useApi("/menu/poll/active");
  const history = useApi(
    `/attendance/my-history?month=${Number(date.slice(5, 7))}&year=${date.slice(0, 4)}`
  );

  // Strictly exclude active poll dishes from the daily Meals tab.
  const pollDishNames = useMemo(() => {
    const set = new Set();
    for (const opt of poll.data?.options ?? []) {
      if (opt?.dishName) set.add(normalizeDish(opt.dishName));
    }
    return set;
  }, [poll.data]);

  const recordsForDay = (history.data ?? []).filter((a) => String(a.date).startsWith(date));
  const statusOf = (mealId) => recordsForDay.find((a) => a.mealType === mealId)?.status;
  const isMealOpen = (meal) => (day > 0 || minutes <= meal.cutoff) && statusOf(meal.id) !== "ATTENDED";
  const openMeals = MEALS.filter(isMealOpen);

  const takingCount = MEALS.filter((m) => statusOf(m.id) !== "OPTED_OUT").length;
  const skippedCount = MEALS.length - takingCount;
  const attendedCount = MEALS.filter((m) => statusOf(m.id) === "ATTENDED").length;

  const setStatus = async (meal, status) => {
    setPending(`${meal.id}:${status}`);
    try {
      await api.post("/attendance/opt-status", { date, mealType: meal.id, status });
      toast.success(
        status === "OPTED_IN"
          ? `${meal.label} confirmed! Dine anytime during ${meal.window}.`
          : `${meal.label} skipped. Thanks for helping reduce food waste.`
      );
      await history.reload();
    } catch (err) {
      toast.failure(err);
    } finally {
      setPending(null);
    }
  };

  const setAllOpen = async (status) => {
    if (openMeals.length === 0) return;
    setPending(`BULK:${status}`);
    try {
      await Promise.all(
        openMeals.map((meal) => api.post("/attendance/opt-status", { date, mealType: meal.id, status }))
      );
      toast.success(
        status === "OPTED_IN"
          ? `Confirmed ${openMeals.length} open meal(s) for ${day === 0 ? "today" : "tomorrow"}.`
          : `Skipped ${openMeals.length} open meal(s) for ${day === 0 ? "today" : "tomorrow"}.`
      );
      await history.reload();
    } catch (err) {
      toast.failure(err);
    } finally {
      setPending(null);
    }
  };

  const rate = async (item, rating) => {
    try {
      await api.post("/menu/rate-dish", { menuItemId: item.id, rating });
      toast.success(`Rated ${item.name} ${rating} out of 5.`);
      menu.reload();
    } catch (err) {
      toast.failure(err);
    }
  };

  return (
    <>
      <PageHeader
        title="Meals"
        description={`${formatDate(date)} · Attendance resets daily at 12:00 AM IST (in ${resetIn}).`}
      >
        <Segmented
          label="Day"
          value={day}
          onChange={setDay}
          options={[
            { id: 0, label: "Today" },
            { id: 1, label: "Tomorrow" }
          ]}
        />
      </PageHeader>

      {/* Daily Overview & Bulk Actions Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-[var(--shadow-card)] sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="good" dot>{takingCount} Taking</Badge>
          <Badge tone={skippedCount > 0 ? "bad" : "neutral"} dot>{skippedCount} Skipped</Badge>
          {attendedCount > 0 && <Badge tone="good">{attendedCount} Attended</Badge>}
          <span className="text-xs text-muted">
            {openMeals.length > 0
              ? `· ${openMeals.length} meal${openMeals.length > 1 ? "s" : ""} open to change`
              : "· All cutoffs passed for today"}
          </span>
        </div>

        {openMeals.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              className="min-h-9 px-3 text-xs"
              busy={pending === "BULK:OPTED_IN"}
              disabled={Boolean(pending) || history.loading}
              onClick={() => setAllOpen("OPTED_IN")}
            >
              <Check aria-hidden className="size-3.5" /> Take all open
            </Button>
            <Button
              variant="secondary"
              className="min-h-9 px-3 text-xs"
              busy={pending === "BULK:OPTED_OUT"}
              disabled={Boolean(pending) || history.loading}
              onClick={() => setAllOpen("OPTED_OUT")}
            >
              <X aria-hidden className="size-3.5" /> Skip all open
            </Button>
          </div>
        )}
      </div>

      {/* Fixed-Size 2×2 Meal Grid: Breakfast, Lunch, Snacks, Dinner */}
      <Query query={menu} rows={4}>
        {(menus) => (
          <div className="grid gap-5 lg:grid-cols-2">
            {MEALS.map((meal) => {
              const Icon = MEAL_ICON[meal.id] ?? UtensilsCrossed;
              const served = menus.find((m) => m.mealType === meal.id);
              const regularItems = (served?.items ?? []).filter(
                (item) => !pollDishNames.has(normalizeDish(item.name))
              );

              const status = statusOf(meal.id);
              const windowEnded = day === 0 && minutes >= meal.windowEnd;
              const open = day > 0 || minutes <= meal.cutoff;
              const minsToCutoff = day === 0 ? meal.cutoff - minutes : null;
              const skipped = status === "OPTED_OUT";
              const confirmed = status === "OPTED_IN";
              const attended = status === "ATTENDED";

              return (
                <section
                  key={meal.id}
                  aria-label={`${meal.label} menu and attendance`}
                  className={`flex h-[440px] min-w-0 flex-col overflow-hidden rounded-2xl border bg-surface shadow-[var(--shadow-card)] transition-colors ${
                    skipped
                      ? "border-danger/40"
                      : confirmed || attended
                      ? "border-accent/45"
                      : "border-line"
                  }`}
                >
                  {/* Fixed Card Header */}
                  <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden
                        className={`grid size-10 shrink-0 place-items-center rounded-lg ${
                          skipped ? "bg-danger-soft text-danger" : MEAL_ACCENT[meal.id] ?? "bg-brand-soft text-brand-ink"
                        }`}
                      >
                        <Icon className="size-5" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-bold tracking-tight">{meal.label}</h2>
                        <p className="truncate text-xs text-muted">
                          {meal.window} · <span className="font-semibold tabular-nums text-ink">₹{meal.rate}</span>
                        </p>
                      </div>
                    </div>

                    {attended ? (
                      <Badge status="ATTENDED" dot>Attended</Badge>
                    ) : skipped ? (
                      <Badge status="OPTED_OUT" dot>Skipped</Badge>
                    ) : confirmed ? (
                      <Badge tone="good" dot>Confirmed</Badge>
                    ) : windowEnded ? (
                      <Badge tone="neutral">Ended</Badge>
                    ) : !open ? (
                      <Badge tone="warn">Cutoff passed</Badge>
                    ) : (
                      <Badge tone="good" dot>Counted in</Badge>
                    )}
                  </div>

                  {/* Scrollable Fixed-Height Menu Body */}
                  <div className="menu-scroll flex-1 min-h-0 overflow-y-auto px-5 py-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <p className="text-xs font-medium text-muted">
                        Menu
                      </p>
                      <span className="text-xs text-muted tabular-nums">
                        {regularItems.length > 0
                          ? `${regularItems.length} dish${regularItems.length > 1 ? "es" : ""}`
                          : "Unpublished"}
                      </span>
                    </div>

                    {regularItems.length > 0 ? (
                      <ul className="divide-y divide-line">
                        {regularItems.map((item) => (
                          <DishRow key={item.id} item={item} onRate={rate} />
                        ))}
                      </ul>
                    ) : (
                      <div className="flex h-[calc(100%-24px)] flex-col items-center justify-center rounded-xl border border-dashed border-line bg-subtle/40 px-4 text-center">
                        <UtensilsCrossed aria-hidden className="size-6 text-muted/70" />
                        <p className="mt-2 text-sm font-semibold text-ink">Menu not published yet</p>
                        <p className="mt-0.5 text-xs text-muted">
                          Standard {meal.label.toLowerCase()} service will be updated by the kitchen.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Pinned Card Footer: Take / Skip Controls */}
                  <div
                    className={`mt-auto shrink-0 border-t px-5 py-3.5 ${
                      attended
                        ? "border-accent/25 bg-accent-soft/55"
                        : skipped
                        ? "border-danger/25 bg-danger-soft/45"
                        : "border-line bg-subtle/50"
                    }`}
                  >
                    {attended ? (
                      <div className="flex min-h-10 items-center justify-between gap-2 text-sm font-semibold text-accent-ink">
                        <span className="inline-flex items-center gap-2">
                          <Check aria-hidden className="size-4 shrink-0" />
                          Checked in &amp; counted
                        </span>
                        <span className="text-xs font-medium opacity-80">₹{meal.rate}</span>
                      </div>
                    ) : open ? (
                      <>
                        <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-medium text-ink">
                            {skipped
                              ? "Skipping — excluded from prep"
                              : confirmed
                              ? "Reserved — show QR pass to dine"
                              : "Default: counted in"}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 tabular-nums text-muted">
                            <Clock aria-hidden className="size-3.5" />
                            {day > 0 ? `Until ${meal.closes}` : `${formatMinsLeft(minsToCutoff)} left`}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            variant={!skipped ? "primary" : "secondary"}
                            aria-pressed={!skipped}
                            busy={pending === `${meal.id}:OPTED_IN`}
                            disabled={Boolean(pending) || history.loading}
                            onClick={() => setStatus(meal, "OPTED_IN")}
                          >
                            {!skipped ? <Check aria-hidden className="size-4" /> : <UtensilsCrossed aria-hidden className="size-4" />}
                            {confirmed ? "Taking" : !skipped ? "Take meal" : "Take instead"}
                          </Button>

                          <Button
                            variant={skipped ? "danger" : "secondary"}
                            className={skipped ? "bg-danger-soft font-bold" : ""}
                            aria-pressed={skipped}
                            busy={pending === `${meal.id}:OPTED_OUT`}
                            disabled={Boolean(pending) || history.loading}
                            onClick={() => setStatus(meal, "OPTED_OUT")}
                          >
                            <X aria-hidden className="size-4" />
                            {skipped ? "Skipped" : "Skip meal"}
                          </Button>
                        </div>
                      </>
                    ) : (
                      <div className="flex min-h-10 items-center justify-between gap-2">
                        <div className="min-w-0 text-xs">
                          <p className="truncate font-semibold text-ink">
                            {windowEnded ? "Serving ended · Resets 12:00 AM" : `Registration closed at ${meal.closes}`}
                          </p>
                          <p className="truncate text-muted">
                            {skipped ? "Marked as skipped today." : "Counted in until serving ends."}
                          </p>
                        </div>
                        <Button
                          variant="secondary"
                          className="min-h-9 shrink-0 px-3 text-xs"
                          onClick={() => setDay(1)}
                        >
                          Tomorrow <ArrowRight aria-hidden className="size-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </Query>
    </>
  );
}
