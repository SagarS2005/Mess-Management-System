import { useState } from "react";
import { Award, CheckCircle2, Vote } from "lucide-react";
import api from "../../api/client";
import { useApi } from "../../api/useApi";
import { useToast } from "../../context/ToastContext";
import { Badge, Card, Empty, PageHeader, Query } from "../../components/ui";
import { formatDate } from "../../lib/format";

export default function Poll() {
  const toast = useToast();
  const poll = useApi("/menu/poll/active");
  const [busy, setBusy] = useState(false);

  const vote = async (option) => {
    setBusy(true);
    try {
      await api.post("/menu/poll/vote", { optionId: option.id });
      toast.success(`Vote saved for ${option.dishName}.`);
      await poll.reload();
    } catch (err) {
      toast.failure(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Weekly special poll"
        description="Poll dishes appear exclusively here. Vote for your favorite — you can change your vote anytime while open."
      />
      <Query
        query={poll}
        empty={
          <Empty icon={Vote} title="No active poll right now">
            The mess manager will launch a poll before the next special meal.
          </Empty>
        }
      >
        {(data) => {
          const topVotes = Math.max(0, ...data.options.map((o) => o.voteCount));
          return (
            <Card
              title={data.title}
              description={[
                data.description,
                data.weekStartDate && `Week of ${formatDate(data.weekStartDate)}`
              ]
                .filter(Boolean)
                .join(" · ")}
              action={<Badge tone="good" dot>{data.totalVotes} vote{data.totalVotes === 1 ? "" : "s"}</Badge>}
            >
              <fieldset disabled={busy} className="space-y-3">
                <legend className="sr-only">{data.title}</legend>
                {data.options.map((o) => {
                  const selected = data.userVotedOptionId === o.id;
                  const leading = topVotes > 0 && o.voteCount === topVotes;
                  return (
                    <label
                      key={o.id}
                      className={`relative flex min-h-14 cursor-pointer items-center gap-3 overflow-hidden rounded-xl border px-4 py-3 transition-colors ${
                        selected ? "border-brand" : "border-line hover:border-field/80"
                      }`}
                    >
                      <span
                        aria-hidden
                        className="absolute inset-y-0 left-0 bg-brand-soft/80 transition-all duration-300"
                        style={{ width: `${o.percentage}%` }}
                      />
                      <input
                        type="radio"
                        name="dish"
                        className="relative size-4 shrink-0 accent-[var(--brand)]"
                        checked={selected}
                        onChange={() => vote(o)}
                      />
                      <span className="relative flex flex-1 flex-wrap items-center gap-2 font-semibold">
                        {o.dishName}
                        {leading && (
                          <Badge tone="warn">
                            <Award aria-hidden className="size-3" /> Leading
                          </Badge>
                        )}
                      </span>
                      <span className="relative shrink-0 text-sm font-bold tabular-nums text-ink">
                        {o.percentage}%
                        <span className="ml-1.5 text-xs font-medium text-muted">({o.voteCount})</span>
                      </span>
                    </label>
                  );
                })}
              </fieldset>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
                <CheckCircle2 aria-hidden className="size-3.5 text-brand" />
                {data.userVotedOptionId
                  ? "Your vote is recorded. Click another dish anytime to change it."
                  : "Select a dish above to cast your vote."}
              </p>
            </Card>
          );
        }}
      </Query>
    </div>
  );
}
