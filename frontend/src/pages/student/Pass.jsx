import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, RefreshCw } from "lucide-react";
import { useApi } from "../../api/useApi";
import { useToast } from "../../context/ToastContext";
import { Button, PageHeader, Query, Segmented } from "../../components/ui";
import { MEALS, mealLabel, useISTClock } from "../../lib/meals";

export default function Pass() {
  const toast = useToast();
  const [meal, setMeal] = useState("");
  const pass = useApi(`/attendance/my-qr${meal ? `?mealType=${meal}` : ""}`);
  const { resetIn } = useISTClock(() => pass.reload());

  const copy = async (token) => {
    await navigator.clipboard.writeText(token);
    toast.success("Pass code copied.");
  };

  return (
    <div className="mx-auto max-w-md">
      <PageHeader
        title="Meal pass"
        description={`Show this at the counter. Works once per meal · Resets at 12:00 AM IST (in ${resetIn}).`}
      />
      <Segmented label="Meal" value={meal} onChange={setMeal} options={[{ id: "", label: "Now" }, ...MEALS]} />

      <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
        <Query query={pass} rows={4}>
          {(data) => (
            <>
              <div className="flex items-center justify-between gap-3 bg-nav-bg px-5 py-4 text-nav-ink">
                <div>
                  <p className="font-display text-xl font-bold tracking-tight">{mealLabel(data.currentMeal)}</p>
                  {data.deadlines?.diningEndStr && (
                    <p className="mt-0.5 text-xs text-nav-muted">Valid until {data.deadlines.diningEndStr}</p>
                  )}
                </div>
                <span className="rounded-md bg-brand px-2.5 py-1 text-xs font-bold text-on-brand">
                  Active
                </span>
              </div>

              <div className="p-5 text-center">
                {/* Always black on white so scanners can read it reliably in dark mode. */}
                <div className="mx-auto w-fit rounded-xl border border-line bg-white p-4">
                  <QRCodeSVG value={data.token} size={228} level="M" title={`${mealLabel(data.currentMeal)} meal pass`} />
                </div>

                <div className="mt-5 border-t border-dashed border-line pt-4">
                  <p className="font-display text-lg font-bold tracking-tight">{data.student.name}</p>
                  <p className="text-sm text-muted">
                    {data.student.roomNo ? `Room ${data.student.roomNo}` : "Campus resident"}
                  </p>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2">
                  <Button variant="secondary" onClick={() => copy(data.token)}>
                    <Copy aria-hidden className="size-4" /> Copy code
                  </Button>
                  <Button variant="secondary" onClick={pass.reload}>
                    <RefreshCw aria-hidden className="size-4" /> Refresh
                  </Button>
                </div>
              </div>
            </>
          )}
        </Query>
      </div>
    </div>
  );
}
