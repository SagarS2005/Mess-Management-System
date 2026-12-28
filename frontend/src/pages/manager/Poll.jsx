import { useState } from "react";
import { Award, Lock, Plus, Trash2, Vote } from "lucide-react";
import api from "../../api/client";
import { useApi } from "../../api/useApi";
import { useToast } from "../../context/ToastContext";
import { Badge, Button, Card, Dialog, Empty, Field, PageHeader, Query } from "../../components/ui";
import { istDate } from "../../lib/meals";
import { formatDate } from "../../lib/format";

function NewPoll({ onClose, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState({ weekStartDate: istDate(), title: "", description: "" });
  const [options, setOptions] = useState([{ id: 1, name: "" }, { id: 2, name: "" }]);
  const [busy, setBusy] = useState(false);
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/menu/poll/create", { ...form, dishOptions: options.map((o) => o.name) });
      toast.success("Poll is live for students.");
      await onCreated();
      onClose();
    } catch (err) {
      toast.failure(err);
      setBusy(false);
    }
  };

  return (
    <Dialog title="New poll" onClose={onClose}>
      <p className="mb-4 text-sm text-muted">Starting a new poll closes the current one. Poll dishes stay inside the Poll tab.</p>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Title">{(id) => <input id={id} className="input" required placeholder="Sunday special" {...bind("title")} />}</Field>
        <Field label="Description (optional)">{(id) => <input id={id} className="input" {...bind("description")} />}</Field>
        <Field label="Week starting">{(id) => <input id={id} className="input" type="date" required {...bind("weekStartDate")} />}</Field>
        {options.map((o, i) => (
          <Field key={o.id} label={`Dish option ${i + 1}`}>
            {(id) => (
              <div className="flex gap-2">
                <input id={id} className="input" required value={o.name} onChange={(e) => setOptions(options.map((x) => (x.id === o.id ? { ...x, name: e.target.value } : x)))} />
                <Button variant="ghost" className="w-11 shrink-0 !px-0" disabled={options.length <= 2} aria-label={`Remove option ${i + 1}`} onClick={() => setOptions(options.filter((x) => x.id !== o.id))}><Trash2 aria-hidden className="size-4" /></Button>
              </div>
            )}
          </Field>
        ))}
        <Button variant="secondary" className="w-full" onClick={() => setOptions([...options, { id: Math.max(...options.map((o) => o.id)) + 1, name: "" }])}><Plus aria-hidden className="size-4" /> Add option</Button>
        <Button type="submit" busy={busy} className="w-full">Start poll</Button>
      </form>
    </Dialog>
  );
}

export default function Poll() {
  const toast = useToast();
  const poll = useApi("/menu/poll/active");
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [busy, setBusy] = useState(null); // "close" | "delete" | null

  const closeActivePoll = async (data) => {
    setBusy("close");
    try {
      await api.patch(`/menu/poll/${data.id}/close`);
      toast.success("Poll closed. Voting has stopped.");
      await poll.reload();
    } catch (err) {
      toast.failure(err);
    } finally {
      setBusy(null);
    }
  };

  const deleteActivePoll = async () => {
    if (!confirmDelete) return;
    setBusy("delete");
    try {
      await api.delete(`/menu/poll/${confirmDelete.id}`);
      toast.success("Poll and all its votes were deleted.");
      setConfirmDelete(null);
      await poll.reload();
    } catch (err) {
      toast.failure(err);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="max-w-2xl">
      <PageHeader title="Weekly special poll" description="Live voting results from students. Poll dishes are only shown in the Poll tab.">
        <Button onClick={() => setCreating(true)}><Plus aria-hidden className="size-4" /> New poll</Button>
      </PageHeader>
      <Query query={poll} empty={<Empty icon={Vote} title="No active poll">Start one to let students pick the next special.</Empty>}>
        {(data) => {
          const topVotes = Math.max(0, ...data.options.map((o) => o.voteCount));
          return (
            <Card
              title={data.title}
              description={[data.description, data.weekStartDate && `Week of ${formatDate(data.weekStartDate)}`].filter(Boolean).join(" · ")}
              action={<Badge tone="good" dot>{data.totalVotes} vote{data.totalVotes === 1 ? "" : "s"}</Badge>}
            >
              <ol className="space-y-4">
                {data.options.map((o) => {
                  const leading = topVotes > 0 && o.voteCount === topVotes;
                  return (
                    <li key={o.id} className={`rounded-xl border p-3.5 ${leading ? "border-[var(--warn-border)] bg-warn-soft/30" : "border-line bg-subtle/30"}`}>
                      <div className="flex justify-between gap-3 text-sm">
                        <span className="flex flex-wrap items-center gap-2 font-semibold">
                          {o.dishName}
                          {leading && <Badge tone="warn"><Award aria-hidden className="size-3" /> Leading</Badge>}
                        </span>
                        <span className="font-bold tabular-nums">
                          {o.percentage}% <span className="text-xs font-medium text-muted">({o.voteCount})</span>
                        </span>
                      </div>
                      <div aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-subtle">
                        <div className={`h-full rounded-full transition-all duration-300 ${leading ? "bg-amber-500" : "bg-brand"}`} style={{ width: `${o.percentage}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
                <Button
                  variant="secondary"
                  className="min-h-9 px-3 text-xs"
                  busy={busy === "close"}
                  disabled={Boolean(busy)}
                  onClick={() => closeActivePoll(data)}
                >
                  <Lock aria-hidden className="size-3.5" /> Close poll
                </Button>
                <Button
                  variant="danger"
                  className="min-h-9 px-3 text-xs"
                  disabled={Boolean(busy)}
                  onClick={() => setConfirmDelete(data)}
                >
                  <Trash2 aria-hidden className="size-3.5" /> Delete poll
                </Button>
              </div>
            </Card>
          );
        }}
      </Query>
      {creating && <NewPoll onClose={() => setCreating(false)} onCreated={poll.reload} />}
      {confirmDelete && (
        <Dialog title="Delete poll?" onClose={() => setConfirmDelete(null)}>
          <p className="text-sm leading-relaxed text-muted">
            This permanently deletes <strong className="text-ink">{confirmDelete.title}</strong>, its{" "}
            <strong className="text-ink">{confirmDelete.options.length} options</strong>, and all{" "}
            <strong className="text-ink">{confirmDelete.totalVotes} vote{confirmDelete.totalVotes === 1 ? "" : "s"}</strong>.
            If you just want to stop voting and keep the record, use <strong className="text-ink">Close poll</strong> instead.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" disabled={busy === "delete"} onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="dangerSolid" busy={busy === "delete"} onClick={deleteActivePoll}>
              <Trash2 aria-hidden className="size-4" /> Delete poll
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
