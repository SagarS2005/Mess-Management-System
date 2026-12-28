import { useState } from "react";
import api from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { Button, Card, Dialog, PageHeader } from "../../components/ui";
import PeriodPicker from "../../components/PeriodPicker";
import BillTable from "../../components/BillTable";
import { MEALS, REBATE_PER_DAY, istDate } from "../../lib/meals";
import { MONTHS, rupees } from "../../lib/format";

export default function BillingRun() {
  const toast = useToast();
  const today = istDate();
  const [period, setPeriod] = useState({ month: Number(today.slice(5, 7)), year: Number(today.slice(0, 4)) });
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const label = `${MONTHS[period.month - 1]} ${period.year}`;

  const run = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/billing/generate-monthly", period);
      setResult({ ...data.data, label, ...period });
      toast.success(`${data.data.totalGenerated} bills generated for ${label}.`);
    } catch (err) {
      toast.failure(err);
    }
    setBusy(false);
    setConfirming(false);
  };

  return (
    <>
      <PageHeader title="Billing run" description="Bills are built from checked-in meals and approved leave." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="Generate bills">
          <PeriodPicker value={period} onChange={setPeriod} />
          <Button className="mt-4 w-full" onClick={() => setConfirming(true)}>Generate for {label}</Button>
        </Card>
        <Card title="How a bill is calculated" description={`Meal charges − ${rupees(REBATE_PER_DAY)} per approved leave day, never below zero.`}>
          <dl className="grid grid-cols-2 gap-x-6 text-sm">
            {MEALS.map((m) => <div key={m.id} className="flex justify-between border-b border-line py-2"><dt>{m.label}</dt><dd className="font-semibold tabular-nums">{rupees(m.rate)}</dd></div>)}
          </dl>
        </Card>
      </div>

      {result && (
        <Card className="mt-4" title={`${result.label}: ${result.totalGenerated} bills`} description={result.skipped.length ? `${result.skipped.length} skipped because they were already paid.` : undefined}>
          <BillTable rows={result.bills.map(({ student, bill }) => ({ ...bill, user: { name: student } }))} />
        </Card>
      )}

      {confirming && (
        <Dialog title={`Generate bills for ${label}?`} onClose={() => setConfirming(false)}>
          <p className="text-sm">Unpaid bills for this month are recalculated. Paid bills are left as they are.</p>
          {period.month === Number(today.slice(5, 7)) && period.year === Number(today.slice(0, 4)) && (
            <p className="mt-3 rounded-lg bg-warn-soft p-3 text-sm text-warn-ink">This month isn't over yet, so totals will only cover meals up to now.</p>
          )}
          <Button className="mt-4 w-full" busy={busy} onClick={run}>Generate bills</Button>
        </Dialog>
      )}
    </>
  );
}
