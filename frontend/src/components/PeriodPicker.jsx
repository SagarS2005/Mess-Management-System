import { MONTHS } from "../lib/format";
import { istDate } from "../lib/meals";
import { Field } from "./ui";

export default function PeriodPicker({ value, onChange }) {
  const thisYear = Number(istDate().slice(0, 4));
  const bind = (key) => ({ value: value[key], onChange: (e) => onChange({ ...value, [key]: Number(e.target.value) }) });
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label="Month">
        {(id) => <select id={id} className="input" {...bind("month")}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>}
      </Field>
      <Field label="Year">
        {(id) => <select id={id} className="input" {...bind("year")}>{[0, 1, 2].map((n) => <option key={n}>{thisYear - n}</option>)}</select>}
      </Field>
    </div>
  );
}
