import { useRef, useState } from "react";
import { MessageSquareWarning } from "lucide-react";
import api from "../../api/client";
import { useApi } from "../../api/useApi";
import { useToast } from "../../context/ToastContext";
import { Button, Card, Empty, Field, PageHeader, Query } from "../../components/ui";
import ComplaintSummary from "../../components/ComplaintSummary";
import { titleCase } from "../../lib/format";

const CATEGORIES = ["FOOD_QUALITY", "HYGIENE", "SERVICE", "TIMING", "OTHER"];
const BLANK = { category: "FOOD_QUALITY", title: "", description: "" };
const MAX_PHOTO = 5 * 1024 * 1024;

export default function Complaints() {
  const toast = useToast();
  const list = useApi("/complaints/my");
  const [form, setForm] = useState(BLANK);
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const tooBig = photo && photo.size > MAX_PHOTO;
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  const submit = async (e) => {
    e.preventDefault();
    const body = new FormData();
    Object.entries(form).forEach(([k, v]) => body.append(k, v));
    if (photo) body.append("photo", photo);
    setBusy(true);
    try {
      await api.post("/complaints/submit", body);
      toast.success("Complaint sent to the warden.");
      setForm(BLANK);
      setPhoto(null);
      fileRef.current.value = "";
      list.reload();
    } catch (err) {
      toast.failure(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Complaints" description="Report a hygiene, food or service problem and follow what happens to it." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="New complaint">
          <form onSubmit={submit} className="space-y-4">
            <Field label="Category">
              {(id) => (
                <select id={id} className="input" {...bind("category")}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
                </select>
              )}
            </Field>
            <Field label="Title">{(id) => <input id={id} className="input" required maxLength={120} placeholder="Rice undercooked at lunch" {...bind("title")} />}</Field>
            <Field label="What happened?">{(id) => <textarea id={id} className="input" rows={4} required maxLength={2000} {...bind("description")} />}</Field>
            <Field label="Photo (optional)" hint="JPEG, PNG or WebP, up to 5 MB">
              {(id) => <input id={id} ref={fileRef} className="input" type="file" accept="image/jpeg,image/png,image/webp" aria-invalid={tooBig || undefined} onChange={(e) => setPhoto(e.target.files[0] ?? null)} />}
            </Field>
            {tooBig && <p role="alert" className="text-sm text-danger">That photo is larger than 5 MB. Choose a smaller one.</p>}
            <Button type="submit" busy={busy} disabled={tooBig} className="w-full">Send complaint</Button>
          </form>
        </Card>

        <Card title="Your complaints">
          <Query query={list} empty={<Empty icon={MessageSquareWarning} title="Nothing reported yet" />}>
            {(items) => <ul className="divide-y divide-line">{items.map((c) => <li key={c.id} className="py-4 first:pt-0 last:pb-0"><ComplaintSummary complaint={c} /></li>)}</ul>}
          </Query>
        </Card>
      </div>
    </>
  );
}
