import { useState } from "react";
import { Camera, CameraOff, CircleCheck, CircleX } from "lucide-react";
import api, { errorMessage } from "../api/client";
import { useApi } from "../api/useApi";
import { Badge, Button, Card, Field, PageHeader, Query, Segmented, Stat } from "../components/ui";
import Scanner from "../components/Scanner";
import { MEALS, currentMeal, istDate, mealLabel, useISTClock } from "../lib/meals";

export default function Counter() {
  const [day, setDay] = useState(0);
  const [meal, setMeal] = useState(currentMeal);
  const [camera, setCamera] = useState(false);
  const [token, setToken] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const { today, resetIn } = useISTClock(() => {
    setDay(0);
    setMeal(currentMeal());
    setResult(null);
  });
  const date = day === 0 ? today : istDate(day);
  const headcount = useApi(`/attendance/headcount?date=${date}&mealType=${meal}`);

  const checkIn = async (value) => {
    if (!value.trim()) return;
    setBusy(true);
    setResult(null);
    try {
      const { data } = await api.post("/attendance/check-in", { token: value.trim(), mealTypeOverride: meal });
      setResult({ ok: true, title: `${data.data.student.name} checked in`, detail: `Room ${data.data.student.roomNo || "N/A"} · ${mealLabel(meal)}`, warning: data.data.warning });
      headcount.reload();
    } catch (err) {
      setResult({ ok: false, title: "Entry refused", detail: errorMessage(err) });
    } finally {
      setToken("");
      setBusy(false);
    }
  };

  const ResultIcon = result?.ok ? CircleCheck : CircleX;

  return (
    <>
      <PageHeader title="Counter" description={`Scan student passes and watch the head-count. Resets at 12:00 AM IST (in ${resetIn}).`}>
        <div className="flex flex-wrap gap-2">
          <Segmented label="Day" value={day} onChange={(d) => { setDay(d); setResult(null); }} options={[{ id: 0, label: "Today" }, { id: 1, label: "Tomorrow" }]} />
          <Segmented label="Meal being served" value={meal} onChange={(m) => { setMeal(m); setResult(null); }} options={MEALS} />
        </div>
      </PageHeader>

      <Query query={headcount} rows={1}>
        {(h) => (
          <>
            {day === 0 && !h.isWindowStarted && (
              <p className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-subtle px-3.5 py-2 text-sm text-muted">
                <Badge tone="warn">Not serving yet</Badge>
                {mealLabel(meal)} check-in opens at {h.diningStartStr} IST.
              </p>
            )}
            {day === 0 && h.isWindowPassed && (
              <p className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-subtle px-3.5 py-2 text-sm text-muted">
                <Badge tone="neutral">Window ended</Badge>
                {mealLabel(meal)} serving window has closed for today. Switch to Tomorrow for upcoming attendance, or wait for the 12:00 AM IST reset.
              </p>
            )}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Checked in" value={h.attendedCount} note={`of ${h.expectedDiners} expected`} />
              <Stat label="Still to come" value={h.pendingCount} />
              <Stat label="Skipping" value={h.optedOutCount} />
              <Stat label="Enrolled" value={h.totalStudents} />
            </div>
          </>
        )}
      </Query>

      <Card
        className="mt-4"
        title="Check in"
        description={day > 0 ? "Switch to Today to scan active student passes." : `Counting against ${mealLabel(meal)} (${date}).`}
        action={
          <Button variant="secondary" aria-pressed={camera} disabled={day > 0} onClick={() => setCamera(!camera)}>
            {camera ? <CameraOff aria-hidden className="size-4" /> : <Camera aria-hidden className="size-4" />}
            {camera ? "Stop camera" : "Use camera"}
          </Button>
        }
      >
        {camera && <div className="mb-4"><Scanner onScan={checkIn} /></div>}
        <form onSubmit={(e) => { e.preventDefault(); checkIn(token); }} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Field label="Pass code" hint="Type, paste or use a handheld scanner." className="flex-1">
            {(id) => <input id={id} className="input font-mono" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} required />}
          </Field>
          <Button type="submit" busy={busy} className="sm:mb-5">Check in</Button>
        </form>
        <div aria-live="assertive">
          {result && (
            <div className={`mt-3 flex gap-3 rounded-xl p-4 ${result.ok ? "bg-brand-soft" : "bg-danger-soft"}`}>
              <ResultIcon aria-hidden className={`size-8 shrink-0 ${result.ok ? "text-brand-ink" : "text-danger"}`} />
              <div>
                <p className="text-lg font-bold">{result.title}</p>
                <p className="text-sm">{result.detail}</p>
                {result.warning && <p className="mt-2 rounded-lg bg-warn-soft p-2 text-sm text-warn-ink">{result.warning}</p>}
              </div>
            </div>
          )}
        </div>
      </Card>
    </>
  );
}
