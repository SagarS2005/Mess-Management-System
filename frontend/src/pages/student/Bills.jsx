import { useState } from "react";
import { Receipt } from "lucide-react";
import api from "../../api/client";
import { useApi } from "../../api/useApi";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { Badge, Button, Card, Dialog, Empty, Field, PageHeader, Query } from "../../components/ui";
import InvoiceButton from "../../components/InvoiceButton";
import PeriodPicker from "../../components/PeriodPicker";
import { REBATE_PER_DAY, istDate } from "../../lib/meals";
import { MONTHS, formatDate, leaveDays, rupees } from "../../lib/format";

// Loaded on demand so the payment SDK never slows down the rest of the app.
const loadRazorpay = () =>
  new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error("checkout failed to load"));
    };
    document.body.appendChild(script);
  });

function BillCard() {
  const { user } = useAuth();
  const toast = useToast();
  const today = istDate();
  const [period, setPeriod] = useState({ month: Number(today.slice(5, 7)), year: Number(today.slice(0, 4)) });
  const bill = useApi(`/billing/my-bill?month=${period.month}&year=${period.year}`);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(null);

  const verify = async (body) => {
    try {
      await api.post("/billing/verify-payment", body);
      toast.success("Payment received. Your bill is marked paid.");
      bill.reload();
    } catch (err) {
      toast.failure(err);
    }
  };

  const pay = async (b) => {
    setBusy(true);
    try {
      const order = (await api.post("/billing/create-order", { billId: b.id })).data.data;
      if (order.isDemoMode) {
        setDemo({ billId: b.id, orderId: order.orderId, amount: order.amount / 100 });
        return;
      }
      await loadRazorpay();
      new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        order_id: order.orderId,
        name: "SmartMess",
        description: `Mess bill, ${MONTHS[b.month - 1]} ${b.year}`,
        prefill: { name: user.name, email: user.email },
        theme: { color: "#0f766e" },
        handler: (r) => verify({ billId: b.id, ...r })
      }).open();
    } catch (err) {
      toast.failure(err);
    } finally {
      setBusy(false);
    }
  };

  const payDemo = async () => {
    setBusy(true);
    await verify({ billId: demo.billId, razorpay_order_id: demo.orderId, razorpay_payment_id: `pay_sim_${Date.now()}`, razorpay_signature: "simulated" });
    setBusy(false);
    setDemo(null);
  };

  return (
    <Card title="Monthly bill">
      <PeriodPicker value={period} onChange={setPeriod} />
      <div className="mt-4">
        <Query query={bill} empty={<Empty icon={Receipt} title="No bill for this month">Accounts generates bills after the month ends.</Empty>} isEmpty={(b) => !b}>
          {(b) => (
            <>
              <div className="flex items-end justify-between gap-3">
                <div><p className="text-sm text-muted">{b.status === "PAID" ? "Amount paid" : "Amount due"}</p><p className="text-3xl font-extrabold tabular-nums">{rupees(b.totalDue)}</p></div>
                <Badge status={b.status} />
              </div>
              <dl className="my-4 divide-y divide-line text-sm">
                {[["Meals attended", b.mealsCount], ["Meal charges", rupees(b.amount)], ["Leave rebate", `− ${rupees(b.rebate)}`]].map(([k, v]) => (
                  <div key={k} className="flex justify-between py-2"><dt className="text-muted">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>
                ))}
              </dl>
              <div className="flex flex-wrap gap-2">
                {b.status !== "PAID" && Number(b.totalDue) >= 1 && <Button busy={busy} onClick={() => pay(b)} className="flex-1">Pay {rupees(b.totalDue)}</Button>}
                <InvoiceButton bill={b} />
              </div>
            </>
          )}
        </Query>
      </div>
      {demo && (
        <Dialog title="Test payment" onClose={() => setDemo(null)}>
          <p className="text-sm">Razorpay keys aren't configured, so this is a simulation. No money moves. The bill of <strong>{rupees(demo.amount)}</strong> will be marked paid.</p>
          <Button className="mt-4 w-full" busy={busy} onClick={payDemo}>Simulate payment</Button>
        </Dialog>
      )}
    </Card>
  );
}

function LeaveCard() {
  const toast = useToast();
  const leaves = useApi("/billing/leaves/my");
  const [form, setForm] = useState({ startDate: "", endDate: "", reason: "" });
  const [busy, setBusy] = useState(false);
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/billing/leave", form);
      toast.success("Leave request sent to the warden.");
      setForm({ startDate: "", endDate: "", reason: "" });
      leaves.reload();
    } catch (err) {
      toast.failure(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Leave rebate" description={`Each approved leave day takes ${rupees(REBATE_PER_DAY)} off that month's bill.`}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="From">{(id) => <input id={id} className="input" type="date" required {...bind("startDate")} />}</Field>
        <Field label="To">{(id) => <input id={id} className="input" type="date" required min={form.startDate} {...bind("endDate")} />}</Field>
        <Field label="Reason" className="sm:col-span-2">{(id) => <textarea id={id} className="input" rows={2} required maxLength={500} {...bind("reason")} />}</Field>
        <Button type="submit" busy={busy} className="sm:col-span-2">Request leave</Button>
      </form>
      <h3 className="mt-6 mb-2 font-semibold">Your requests</h3>
      <Query query={leaves} empty={<Empty title="No leave requests yet" />}>
        {(items) => (
          <ul className="divide-y divide-line">
            {items.map((l) => (
              <li key={l.id} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold">{formatDate(l.startDate)} – {formatDate(l.endDate)} · {leaveDays(l)} {leaveDays(l) === 1 ? "day" : "days"}</p>
                  <Badge status={l.status} />
                </div>
                <p className="text-sm text-muted">{l.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </Query>
    </Card>
  );
}

export default function Bills() {
  return (
    <>
      <PageHeader title="Bills and leave" />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <BillCard />
        <LeaveCard />
      </div>
    </>
  );
}
