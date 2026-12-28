import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Scale } from "lucide-react";
import api from "../../api/client";
import { useApi } from "../../api/useApi";
import { useToast } from "../../context/ToastContext";
import { Badge, Button, Card, Empty, Field, PageHeader, Query, Segmented, Stat } from "../../components/ui";
import { MEALS, currentMeal, istDate, mealLabel } from "../../lib/meals";
import { formatDate } from "../../lib/format";

const byDate = (trends) =>
  Object.values(
    trends.reduce((acc, t) => {
      const day = (acc[t.date] ??= { date: t.date, eaten: 0, left: 0 });
      day.eaten = Number((day.eaten + t.consumedKg).toFixed(1));
      day.left = Number((day.left + t.wastedKg).toFixed(1));
      return acc;
    }, {})
  );
const shortDate = (d) => formatDate(d).replace(/ \d{4}$/, "");

function Trend({ trends }) {
  const data = byDate(trends);
  return (
    <>
      <div className="h-64" role="img" aria-label="Stacked bar chart of food eaten and left over per day. The same figures are in the table below.">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ left: -16 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fill: "var(--muted)", fontSize: 12 }} stroke="var(--line)" />
            <YAxis unit=" kg" width={72} tick={{ fill: "var(--muted)", fontSize: 12 }} stroke="var(--line)" />
            <Tooltip labelFormatter={shortDate} formatter={(v) => `${v} kg`} cursor={{ fill: "var(--subtle)" }} contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 8, color: "var(--ink)" }} />
            <Legend formatter={(v) => <span style={{ color: "var(--ink)" }}>{v}</span>} />
            <Bar dataKey="eaten" name="Eaten" stackId="food" fill="var(--chart-used)" isAnimationActive={false} />
            <Bar dataKey="left" name="Left over" stackId="food" fill="var(--chart-waste)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2">
        <summary className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-ink">Show as table</summary>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular-nums">
            <thead><tr className="border-b border-line">{["Date", "Meal", "Cooked (kg)", "Left over (kg)", "Waste"].map((h) => <th key={h} scope="col" className="py-2 pr-3">{h}</th>)}</tr></thead>
            <tbody>
              {trends.map((t) => (
                <tr key={`${t.date}-${t.mealType}`} className="border-b border-line"><td className="py-2 pr-3 whitespace-nowrap">{formatDate(t.date)}</td><td className="pr-3">{mealLabel(t.mealType)}</td><td className="pr-3">{t.preparedKg}</td><td className="pr-3">{t.wastedKg}</td><td>{t.wasteRate}%</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

export default function Wastage() {
  const toast = useToast();
  const [meal, setMeal] = useState(currentMeal);
  const [days, setDays] = useState(14);
  const [form, setForm] = useState({ date: istDate(), preparedKg: "", consumedKg: "", remarks: "" });
  const [busy, setBusy] = useState(false);
  const analytics = useApi(`/wastage/analytics?days=${days}`);
  const forecast = useApi(`/wastage/forecast?targetDate=${istDate(1)}&mealType=${meal}`);
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  const over = form.consumedKg !== "" && Number(form.consumedKg) > Number(form.preparedKg);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/wastage/record", { ...form, mealType: meal });
      toast.success(`${mealLabel(meal)} leftovers recorded.`);
      setForm({ ...form, preparedKg: "", consumedKg: "", remarks: "" });
      analytics.reload();
    } catch (err) {
      toast.failure(err);
    } finally {
      setBusy(false);
    }
  };

  const kg = (id, key) => <input id={id} className="input" type="number" min="0" step="0.1" inputMode="decimal" required {...bind(key)} />;

  return (
    <>
      <PageHeader title="Food waste" description="Plan tomorrow's quantity and log what was left over.">
        <Segmented label="Meal" value={meal} onChange={setMeal} options={MEALS} />
      </PageHeader>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title={`Forecast: ${mealLabel(meal).toLowerCase()} tomorrow`}>
          <Query query={forecast} rows={2}>
            {(f) => (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Stat label="Expected diners" value={f.predictedFootfall} />
                  <Stat label="Cook about" value={`${f.recommendedFoodKg} kg`} />
                </div>
                <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
                  <Badge tone={f.confidence === "High" ? "good" : "warn"}>{f.confidence} confidence</Badge>
                  {f.currentOptOuts} skipping so far
                </p>
              </>
            )}
          </Query>
        </Card>

        <Card title={`Log ${mealLabel(meal).toLowerCase()}`} description="Saving again for the same date and meal overwrites it.">
          <form onSubmit={submit} className="grid grid-cols-2 gap-3">
            <Field label="Date" className="col-span-2">{(id) => <input id={id} className="input" type="date" required max={istDate()} {...bind("date")} />}</Field>
            <Field label="Cooked (kg)">{(id) => kg(id, "preparedKg")}</Field>
            <Field label="Eaten (kg)">{(id) => kg(id, "consumedKg")}</Field>
            <Field label="Remarks (optional)" className="col-span-2">{(id) => <input id={id} className="input" {...bind("remarks")} />}</Field>
            {over && <p role="alert" className="col-span-2 text-sm text-danger">Eaten can't be more than cooked.</p>}
            <Button type="submit" busy={busy} disabled={over} className="col-span-2">Save record</Button>
          </form>
        </Card>
      </div>

      <Card className="mt-4" title="Trend" action={<Segmented label="Range" value={days} onChange={setDays} options={[{ id: 14, label: "14 days" }, { id: 30, label: "30 days" }, { id: 90, label: "90 days" }]} />}>
        <Query query={analytics} isEmpty={(a) => !a.trends.length} empty={<Empty icon={Scale} title="No records in this range">Log a meal above to start the trend.</Empty>}>
          {(a) => (
            <>
              <div className="mb-4 grid grid-cols-3 gap-2 text-center">
                {[["Cooked", `${a.summary.totalPreparedKg} kg`], ["Left over", `${a.summary.totalWastedKg} kg`], ["Waste rate", `${a.summary.overallWasteRate}%`]].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-subtle p-3"><p className="text-xs text-muted">{k}</p><p className="font-extrabold tabular-nums sm:text-xl">{v}</p></div>
                ))}
              </div>
              <Trend trends={a.trends} />
              <ul className="mt-3 space-y-2">{a.suggestions.map((s) => <li key={s} className="rounded-lg bg-warn-soft p-3 text-sm text-warn-ink">{s}</li>)}</ul>
            </>
          )}
        </Query>
      </Card>
    </>
  );
}
