import { useState } from "react";
import { MessageSquareWarning } from "lucide-react";
import api from "../api/client";
import { useApi } from "../api/useApi";
import { useToast } from "../context/ToastContext";
import { Button, Empty, Field, PageHeader, Query, Segmented } from "../components/ui";
import ComplaintSummary from "../components/ComplaintSummary";

function Ticket({ complaint, onSaved }) {
  const toast = useToast();
  const [remark, setRemark] = useState("");
  const [saving, setSaving] = useState(null);

  const update = async (status) => {
    setSaving(status);
    try {
      await api.patch(`/complaints/${complaint.id}/status`, { status, ...(remark.trim() && { wardenRemark: remark.trim() }) });
      toast.success(status === "RESOLVED" ? "Marked resolved." : "Marked in progress.");
      setRemark("");
      await onSaved();
    } catch (err) {
      toast.failure(err);
    } finally {
      setSaving(null);
    }
  };

  return (
    <li className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <ComplaintSummary complaint={complaint} />
      {complaint.status !== "RESOLVED" && (
        <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3 sm:flex-row sm:items-end">
          <Field label="Remark for the student" className="flex-1">
            {(id) => <input id={id} className="input" maxLength={1000} value={remark} onChange={(e) => setRemark(e.target.value)} />}
          </Field>
          {complaint.status === "PENDING" && <Button variant="secondary" busy={saving === "IN_PROGRESS"} disabled={!!saving} onClick={() => update("IN_PROGRESS")}>Start work</Button>}
          <Button busy={saving === "RESOLVED"} disabled={!!saving} onClick={() => update("RESOLVED")}>Resolve</Button>
        </div>
      )}
    </li>
  );
}

export default function ComplaintQueue() {
  const [filter, setFilter] = useState("open");
  const list = useApi("/complaints/all");
  const match = (c) => (filter === "open" ? c.status !== "RESOLVED" : c.status === "RESOLVED");

  return (
    <>
      <PageHeader title="Complaints" description={list.data ? `${list.data.filter((c) => c.status !== "RESOLVED").length} open` : undefined}>
        <Segmented label="Filter" value={filter} onChange={setFilter} options={[{ id: "open", label: "Open" }, { id: "resolved", label: "Resolved" }]} />
      </PageHeader>
      <Query query={list} isEmpty={(d) => !d.some(match)} empty={<Empty icon={MessageSquareWarning} title={filter === "open" ? "Queue is clear" : "Nothing resolved yet"} />}>
        {(items) => <ul className="space-y-3">{items.filter(match).map((c) => <Ticket key={c.id} complaint={c} onSaved={list.reload} />)}</ul>}
      </Query>
    </>
  );
}
