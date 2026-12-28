import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, RefreshCw } from "lucide-react";
import { useApi } from "../../api/useApi";
import { useToast } from "../../context/ToastContext";
import { Button, Card, PageHeader, Query, Segmented } from "../../components/ui";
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
      <PageHeader title="Meal pass" description={`Show this at the counter. Works once per meal · Resets at 12:00 AM IST (in ${resetIn}).`} />
      <Segmented label="Meal" value={meal} onChange={setMeal} options={[{ id: "", label: "Now" }, ...MEALS]} />
      <Card className="mt-4 text-center">
        <Query query={pass} rows={4}>
          {(data) => (
            <>
              <p className="text-xl font-extrabold">{mealLabel(data.currentMeal)}</p>
              {data.deadlines?.diningEndStr && (
                <p className="mt-0.5 text-xs text-muted">Valid until {data.deadlines.diningEndStr}</p>
              )}
              {/* Always black on white so scanners can read it in dark mode. */}
              <div className="mx-auto my-4 w-fit rounded-xl bg-white p-4">
                <QRCodeSVG value={data.token} size={232} level="M" title={`${mealLabel(data.currentMeal)} meal pass`} />
              </div>
              <p className="font-semibold">{data.student.name}</p>
              <p className="text-sm text-muted">{data.student.roomNo ? `Room ${data.student.roomNo}` : "Campus resident"}</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => copy(data.token)}><Copy aria-hidden className="size-4" /> Copy code</Button>
                <Button variant="secondary" onClick={pass.reload}><RefreshCw aria-hidden className="size-4" /> Refresh</Button>
              </div>
            </>
          )}
        </Query>
      </Card>
    </div>
  );
}
