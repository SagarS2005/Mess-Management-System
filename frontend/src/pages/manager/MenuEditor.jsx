import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import api from "../../api/client";
import { useApi } from "../../api/useApi";
import { useToast } from "../../context/ToastContext";
import { Button, Card, Field, PageHeader, Query, Segmented } from "../../components/ui";
import { MEALS, currentMeal, istDate, mealLabel, useISTClock } from "../../lib/meals";
import { titleCase } from "../../lib/format";

const CATEGORIES = ["VEG", "NON_VEG", "JAIN", "VEGAN", "BEVERAGE"];
let nextKey = 0;
const row = (item = {}) => ({
  key: ++nextKey,
  name: item.name ?? "",
  category: item.category ?? "VEG",
  calories: item.calories ?? "",
  allergens: item.allergens?.join(", ") ?? "",
  isSpecial: item.isSpecial ?? false
});

/** Starts from the published menu, so editing one dish can't silently drop the others. */
function Editor({ date, meal, existing, onSaved }) {
  const toast = useToast();
  const [title, setTitle] = useState(existing?.title ?? `${mealLabel(meal)} menu`);
  const [rows, setRows] = useState(() => (existing?.items.length ? existing.items.map(row) : [row()]));
  const [busy, setBusy] = useState(false);
  const patch = (key, change) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...change } : r)));
  const hasRatings = existing?.items.some((i) => i.ratingsCount > 0);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/menu/daily", {
        date,
        mealType: meal,
        title,
        description: existing?.description ?? undefined,
        items: rows.filter((r) => r.name.trim()).map(({ name, category, calories, allergens, isSpecial }) => ({
          name, category, calories, isSpecial, allergens: allergens.split(",").map((a) => a.trim()).filter(Boolean)
        }))
      });
      toast.success(`${mealLabel(meal)} menu published.`);
      await onSaved();
    } catch (err) {
      toast.failure(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Menu title">{(id) => <input id={id} className="input" value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      {rows.map((r, i) => (
        <fieldset key={r.key} className="grid grid-cols-2 gap-3 rounded-xl border border-line p-3 lg:grid-cols-12">
          <legend className="px-1 text-sm font-bold">Dish {i + 1}</legend>
          <Field label="Name" className="col-span-2 lg:col-span-4">{(id) => <input id={id} className="input" required value={r.name} onChange={(e) => patch(r.key, { name: e.target.value })} />}</Field>
          <Field label="Category" className="lg:col-span-3">
            {(id) => <select id={id} className="input" value={r.category} onChange={(e) => patch(r.key, { category: e.target.value })}>{CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select>}
          </Field>
          <Field label="Calories" className="lg:col-span-2">{(id) => <input id={id} className="input" type="number" min="0" inputMode="numeric" value={r.calories} onChange={(e) => patch(r.key, { calories: e.target.value })} />}</Field>
          <Field label="Allergens" className="col-span-2 lg:col-span-3">{(id) => <input id={id} className="input" placeholder="Milk, nuts" value={r.allergens} onChange={(e) => patch(r.key, { allergens: e.target.value })} />}</Field>
          <div className="col-span-2 flex items-center justify-between lg:col-span-12">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--brand)]" checked={r.isSpecial} onChange={(e) => patch(r.key, { isSpecial: e.target.checked })} /> Chef's pick (regular menu highlight)</label>
            <Button variant="ghost" disabled={rows.length === 1} onClick={() => setRows(rows.filter((x) => x.key !== r.key))} aria-label={`Remove dish ${i + 1}`}><Trash2 aria-hidden className="size-4" /> Remove</Button>
          </div>
        </fieldset>
      ))}
      {hasRatings && <p className="rounded-lg bg-warn-soft p-3 text-sm text-warn-ink">Students have rated this menu. Publishing again replaces the dishes and clears those ratings.</p>}
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="secondary" onClick={() => setRows([...rows, row()])}><Plus aria-hidden className="size-4" /> Add dish</Button>
        <Button type="submit" busy={busy}>{existing?.items.length ? "Update menu" : "Publish menu"}</Button>
      </div>
    </form>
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
      <PageHeader title="Menu" description="What students see on their Meals page.">
        <Segmented label="Day" value={day} onChange={setDay} options={[{ id: 0, label: "Today" }, { id: 1, label: "Tomorrow" }]} />
      </PageHeader>
      <Segmented label="Meal" value={meal} onChange={setMeal} options={MEALS} />
      <Card className="mt-4">
        <Query query={menu}>
          {(menus) => <Editor key={`${date}-${meal}`} date={date} meal={meal} existing={menus.find((m) => m.mealType === meal)} onSaved={menu.reload} />}
        </Query>
      </Card>
    </>
  );
}
