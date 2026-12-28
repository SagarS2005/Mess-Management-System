import { useState } from "react";
import { CalendarDays } from "lucide-react";
import api from "../../api/client";
import { useApi } from "../../api/useApi";
import { useToast } from "../../context/ToastContext";
import { Badge, Button, Dialog, Empty, PageHeader, Query, Segmented } from "../../components/ui";
import { REBATE_PER_DAY } from "../../lib/meals";
import { formatDate, leaveDays, rupees } from "../../lib/format";

export default function Leaves() {
  const toast = useToast();
  const [filter, setFilter] = useState("pending");
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  const leaves = useApi("/billing/leaves/all");
  const match = (l) => (l.status === "PENDING") === (filter === "pending");

  // A decision can't be changed later (the API rejects it), so it is confirmed first.
  const confirm = async () => {
    setBusy(true);
    try {
      await api.patch(`/billing/leave/${review.leave.id}/review`, { status: review.status });
      toast.success(review.status === "APPROVED" ? "Leave approved." : "Leave rejected.");
    } catch (err) {
      toast.failure(err);
    }
    await leaves.reload();
    setReview(null);
    setBusy(false);
  };

  return (
    <>
      <PageHeader title="Leave requests" description={`An approved day takes ${rupees(REBATE_PER_DAY)} off the student's mess bill.`}>
        <Segmented label="Filter" value={filter} onChange={setFilter} options={[{ id: "pending", label: "Pending" }, { id: "decided", label: "Decided" }]} />
      </PageHeader>
      <Query query={leaves} isEmpty={(d) => !d.some(match)} empty={<Empty icon={CalendarDays} title={filter === "pending" ? "No requests waiting" : "No decisions yet"} />}>
        {(items) => (
          <ul className="space-y-3">
            {items.filter(match).map((l) => (
              <li key={l.id} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{l.user.name}</h2>
                    <p className="text-xs text-muted">Room {l.user.roomNo || "N/A"} · {l.user.email}</p>
                  </div>
                  <Badge status={l.status} />
                </div>
                <p className="mt-3 text-sm font-semibold">{formatDate(l.startDate)} – {formatDate(l.endDate)} · {leaveDays(l)} {leaveDays(l) === 1 ? "day" : "days"} · {rupees(leaveDays(l) * REBATE_PER_DAY)} rebate</p>
                <p className="mt-1 text-sm break-words">{l.reason}</p>
                {l.status === "PENDING" ? (
                  <div className="mt-3 flex justify-end gap-2">
                    <Button variant="danger" onClick={() => setReview({ leave: l, status: "REJECTED" })}>Reject</Button>
                    <Button onClick={() => setReview({ leave: l, status: "APPROVED" })}>Approve</Button>
                  </div>
                ) : (
                  l.approvedBy && <p className="mt-2 text-xs text-muted">Reviewed by {l.approvedBy}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Query>
      {review && (
        <Dialog title={review.status === "APPROVED" ? "Approve leave?" : "Reject leave?"} onClose={() => setReview(null)}>
          <p className="text-sm">{review.leave.user.name}, {formatDate(review.leave.startDate)} – {formatDate(review.leave.endDate)}. This can't be changed afterwards.</p>
          <Button className="mt-4 w-full" busy={busy} onClick={confirm}>{review.status === "APPROVED" ? "Approve" : "Reject"}</Button>
        </Dialog>
      )}
    </>
  );
}
