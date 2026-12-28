import { useState } from "react";
import { Plus, Sparkles, Trash2, UtensilsCrossed } from "lucide-react";
import api from "../../api/client";
import { useApi } from "../../api/useApi";
import { useToast } from "../../context/ToastContext";
import { Badge, Button, Card, Dialog, Empty, Field, PageHeader, Query, Segmented } from "../../components/ui";
import { MEALS, currentMeal, istDate, mealLabel, useISTClock } from "../../lib/meals";
import { formatDate, titleCase } from "../../lib/format";

const CATEGORIES = ["VEG", "NON_VEG", "JAIN", "VEGAN", "BEVERAGE"];
let nextKey = 0;

const makeRow = (item = {}) => ({
  key: ++nextKey,
  id: item.id ?? null,
  name: item.name ?? "",
  category: item.category ?? "VEG",
  calories: item.calories ?? "",
  allergens: item.allergens?.join(", ") ?? "",
  isSpecial: item.isSpecial ?? false,
  ratingsCount: item.ratingsCount ?? 0
});

function DietMark({ category }) {
  const isNonVeg = category === "NON_VEG";
  return (
    <span
      aria-hidden
      className={`grid size-4 shrink-0 place-items-center rounded-[4px] border ${
        isNonVeg ? "border-danger" : "border-brand"
      }`}
      title={titleCase(category)}
    >
      <span className={`size-1.5 rounded-full ${isNonVeg ? "bg-danger" : "bg-brand"}`} />
    </span>
  );
}

/**
 * Starts from the published menu so editing one dish won't drop the others.
 * Supports removing individual dishes (saved or draft), removing special dishes,
 * and clearing the entire meal menu while preserving attendance & wastage logs.
 */
function Editor({ date, meal, existing, onSaved }) {
  const toast = useToast();
  const [title, setTitle] = useState(existing?.title ?? `${mealLabel(meal)} menu`);
  const [rows, setRows] = useState(() => (existing?.items.length ? existing.items.map(makeRow) : []));
  const [busy, setBusy] = useState(false);
  const [removingKey, setRemovingKey] = useState(null);
  const [confirmMode, setConfirmMode] = useState(null); // "all" | "specials" | null

  const patch = (key, change) =>
    setRows((list) => list.map((r) => (r.key === key ? { ...r, ...change } : r)));

  const publishedCount = existing?.items.length ?? 0;
  const specialPublishedCount = existing?.items.filter((i) => i.isSpecial).length ?? 0;
  const specialDraftCount = rows.filter((r) => r.isSpecial).length;
  const totalRatings = existing?.items.reduce((sum, i) => sum + (i.ratingsCount ?? 0), 0) ?? 0;
  const hasRatings = totalRatings > 0;
  const namedRows = rows.filter((r) => r.name.trim());

  const submit = async (e) => {
    e.preventDefault();
    if (namedRows.length === 0) {
      if (publishedCount > 0) {
        setConfirmMode("all");
      } else {
        toast.failure({ response: { data: { message: "Add at least one dish before publishing." } } });
      }
      return;
    }

    setBusy(true);
    try {
      await api.post("/menu/daily", {
        date,
        mealType: meal,
        title: title.trim() || `${mealLabel(meal)} menu`,
        description: existing?.description ?? undefined,
        items: namedRows.map(({ name, category, calories, allergens, isSpecial }) => ({
          name,
          category,
          calories,
          isSpecial,
          allergens: allergens.split(",").map((a) => a.trim()).filter(Boolean)
        }))
      });
      toast.success(`${mealLabel(meal)} menu ${publishedCount ? "updated" : "published"}.`);
      await onSaved();
    } catch (err) {
      toast.failure(err);
    } finally {
      setBusy(false);
    }
  };

  const removeRow = async (target) => {
    if (!target.id) {
      setRows((list) => list.filter((r) => r.key !== target.key));
      return;
    }

    setRemovingKey(target.key);
    try {
      await api.delete(`/menu/daily/items/${target.id}`);
      toast.success(`Removed "${target.name}" from ${mealLabel(meal).toLowerCase()} menu.`);
      await onSaved();
    } catch (err) {
      toast.failure(err);
    } finally {
      setRemovingKey(null);
    }
  };

  const runClear = async () => {
    const specialsOnly = confirmMode === "specials";
    setBusy(true);
    try {
      const { data } = await api.delete("/menu/daily", {
        params: { date, mealType: meal, specialsOnly }
      });
      toast.success(
        data?.message ||
          (specialsOnly
            ? `Special dishes removed from ${mealLabel(meal).toLowerCase()} menu.`
            : `${mealLabel(meal)} menu cleared.`)
      );
      setConfirmMode(null);
      await onSaved();
    } catch (err) {
      toast.failure(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {/* Status & destructive menu actions */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-subtle/60 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge tone={publishedCount > 0 ? "good" : "neutral"} dot>
            {publishedCount > 0 ? `${publishedCount} published` : "Not published"}
          </Badge>
          {specialDraftCount > 0 && (
            <Badge tone="warn">
              <Sparkles aria-hidden className="size-3" />
              {specialDraftCount} special
            </Badge>
          )}
          {hasRatings && (
            <span className="text-xs text-muted tabular-nums">
              {totalRatings} student rating{totalRatings === 1 ? "" : "s"}
            </span>
          )}
        </div>

        {(publishedCount > 0 || specialPublishedCount > 0) && (
          <div className="flex flex-wrap items-center gap-2">
            {specialPublishedCount > 0 && (
              <Button
                variant="secondary"
                className="min-h-9 px-3 text-xs"
                disabled={busy || Boolean(removingKey)}
                onClick={() => setConfirmMode("specials")}
              >
                <Sparkles aria-hidden className="size-3.5 text-warn-ink" />
                Remove special menu
              </Button>
            )}
            <Button
              variant="danger"
              className="min-h-9 px-3 text-xs"
              disabled={busy || Boolean(removingKey)}
              onClick={() => setConfirmMode("all")}
            >
              <Trash2 aria-hidden className="size-3.5" />
              Clear menu
            </Button>
          </div>
        )}
      </div>

      <form onSubmit={submit} className="space-y-4">
        <Field label="Menu title">
          {(id) => (
            <input
              id={id}
              className="input max-w-md"
              placeholder={`${mealLabel(meal)} menu`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          )}
        </Field>

        {rows.length === 0 ? (
          <Empty icon={UtensilsCrossed} title={`No dishes set for ${mealLabel(meal).toLowerCase()}`}>
            <p>Students will see this meal as unpublished until you add a dish and publish.</p>
            <Button
              variant="secondary"
              className="mt-4"
              onClick={() => setRows([makeRow()])}
            >
              <Plus aria-hidden className="size-4" /> Add first dish
            </Button>
          </Empty>
        ) : (
          <div className="space-y-3">
            {rows.map((r, i) => (
              <fieldset
                key={r.key}
                className={`rounded-2xl border p-4 transition-colors ${
                  r.isSpecial
                    ? "border-[var(--warn-border)] bg-warn-soft/25"
                    : "border-line bg-surface"
                }`}
              >
                <legend className="flex items-center gap-2 px-1.5 text-xs font-semibold text-muted">
                  <DietMark category={r.category} />
                  <span>Dish {i + 1}</span>
                  {r.id ? (
                    <span className="text-muted/80">Saved</span>
                  ) : (
                    <Badge tone="neutral">Draft</Badge>
                  )}
                  {r.isSpecial && <Badge tone="warn">Special menu</Badge>}
                </legend>

                <div className="mt-1 grid grid-cols-2 gap-3 lg:grid-cols-12">
                  <Field label="Dish name" className="col-span-2 lg:col-span-4">
                    {(id) => (
                      <input
                        id={id}
                        className="input"
                        required
                        placeholder="e.g. Paneer Butter Masala"
                        value={r.name}
                        onChange={(e) => patch(r.key, { name: e.target.value })}
                      />
                    )}
                  </Field>
                  <Field label="Category" className="lg:col-span-3">
                    {(id) => (
                      <select
                        id={id}
                        className="input"
                        value={r.category}
                        onChange={(e) => patch(r.key, { category: e.target.value })}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>{titleCase(c)}</option>
                        ))}
                      </select>
                    )}
                  </Field>
                  <Field label="Calories" className="lg:col-span-2">
                    {(id) => (
                      <input
                        id={id}
                        className="input tabular-nums"
                        type="number"
                        min="0"
                        inputMode="numeric"
                        placeholder="kcal"
                        value={r.calories}
                        onChange={(e) => patch(r.key, { calories: e.target.value })}
                      />
                    )}
                  </Field>
                  <Field label="Allergens" className="col-span-2 lg:col-span-3">
                    {(id) => (
                      <input
                        id={id}
                        className="input"
                        placeholder="Milk, nuts"
                        value={r.allergens}
                        onChange={(e) => patch(r.key, { allergens: e.target.value })}
                      />
                    )}
                  </Field>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
                  <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
                    <input
                      type="checkbox"
                      className="size-4 rounded accent-[var(--brand)]"
                      checked={r.isSpecial}
                      onChange={(e) => patch(r.key, { isSpecial: e.target.checked })}
                    />
                    Mark as special menu item (Chef's pick)
                  </label>

                  <Button
                    variant="ghost"
                    className="min-h-9 px-3 text-xs text-danger hover:bg-danger-soft hover:text-danger"
                    busy={removingKey === r.key}
                    disabled={busy || (Boolean(removingKey) && removingKey !== r.key)}
                    onClick={() => removeRow(r)}
                    aria-label={`Remove ${r.name || `dish ${i + 1}`}`}
                  >
                    <Trash2 aria-hidden className="size-4" />
                    {r.id ? "Remove dish" : "Discard row"}
                  </Button>
                </div>
              </fieldset>
            ))}
          </div>
        )}

        {hasRatings && rows.length > 0 && (
          <p className="rounded-xl border border-[var(--warn-border)] bg-warn-soft/70 p-3 text-sm text-warn-ink">
            Students have submitted {totalRatings} rating{totalRatings === 1 ? "" : "s"} for this menu. Saving updates replaces the dish list and clears those ratings.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={busy || Boolean(removingKey)}
              onClick={() => setRows((list) => [...list, makeRow()])}
            >
              <Plus aria-hidden className="size-4" /> Add dish
            </Button>
            <Button
              variant="secondary"
              disabled={busy || Boolean(removingKey)}
              onClick={() => setRows((list) => [...list, makeRow({ isSpecial: true })])}
            >
              <Sparkles aria-hidden className="size-4 text-warn-ink" /> Add special dish
            </Button>
          </div>

          <Button type="submit" busy={busy} disabled={rows.length === 0 || Boolean(removingKey)}>
            {publishedCount > 0 ? "Update menu" : "Publish menu"}
          </Button>
        </div>
      </form>

      {confirmMode && (
        <Dialog
          title={confirmMode === "specials" ? "Remove special menu?" : `Clear ${mealLabel(meal).toLowerCase()} menu?`}
          onClose={() => setConfirmMode(null)}
        >
          <p className="text-sm leading-relaxed text-muted">
            {confirmMode === "specials" ? (
              <>
                This removes all <strong className="text-ink">{specialPublishedCount} special dish{specialPublishedCount === 1 ? "" : "es"}</strong> from{" "}
                <strong className="text-ink">{mealLabel(meal)} ({formatDate(date)})</strong>. Regular dishes stay published.
              </>
            ) : (
              <>
                This removes all <strong className="text-ink">{publishedCount} dish{publishedCount === 1 ? "" : "es"}</strong> from{" "}
                <strong className="text-ink">{mealLabel(meal)} ({formatDate(date)})</strong>. Attendance and food waste records are kept safely.
              </>
            )}
          </p>
          {hasRatings && (
            <p className="mt-3 rounded-xl border border-[var(--warn-border)] bg-warn-soft/70 p-3 text-xs text-warn-ink">
              Ratings attached to removed dishes will also be cleared.
            </p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => setConfirmMode(null)}>
              Cancel
            </Button>
            <Button variant="dangerSolid" busy={busy} onClick={runClear}>
              <Trash2 aria-hidden className="size-4" />
              {confirmMode === "specials" ? "Remove special dishes" : "Clear menu"}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}

export default function MenuEditor() {
  const [day, setDay] = useState(0);
  const [meal, setMeal] = useState(currentMeal);
  const { today } = useISTClock();
  const date = day === 0 ? today : istDate(day);
  const menu = useApi(`/menu/daily?date=${date}`);

  return (
    <>
      <PageHeader
        title="Menu"
        description={`Manage regular and special dishes for ${formatDate(date)}. Changes update students' Meals view immediately.`}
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

      <Segmented label="Meal" value={meal} onChange={setMeal} options={MEALS} />

      <Card className="mt-4">
        <Query query={menu}>
          {(menus) => {
            const existing = menus.find((m) => m.mealType === meal);
            const itemSig = (existing?.items ?? []).map((i) => `${i.id}:${i.isSpecial}`).join(",");
            return (
              <Editor
                key={`${date}-${meal}-${itemSig}`}
                date={date}
                meal={meal}
                existing={existing}
                onSaved={menu.reload}
              />
            );
          }}
        </Query>
      </Card>
    </>
  );
}
