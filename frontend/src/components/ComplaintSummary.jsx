import { Image } from "lucide-react";
import { Badge } from "./ui";
import { formatDate, titleCase } from "../lib/format";

export default function ComplaintSummary({ complaint: c }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold">{c.title}</h3>
        <Badge status={c.status} />
      </div>
      <p className="text-xs text-muted">
        {titleCase(c.category)} · {formatDate(c.createdAt)}
        {c.user && ` · ${c.user.name}, room ${c.user.roomNo || "N/A"}`}
      </p>
      <p className="mt-2 text-sm break-words">{c.description}</p>
      {c.photoUrl && (
        <a href={c.photoUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-ink underline">
          <Image aria-hidden className="size-4" /> View photo
        </a>
      )}
      {c.wardenRemark && <p className="mt-2 rounded-lg bg-subtle p-3 text-sm"><strong>Staff remark:</strong> {c.wardenRemark}</p>}
    </>
  );
}
