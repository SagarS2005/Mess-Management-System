import InvoiceButton from "./InvoiceButton";
import { Badge } from "./ui";
import { MONTHS, rupees } from "../lib/format";

/** A table on wide screens; each row stacks into a labelled card on phones. */
export default function BillTable({ rows }) {
  const columns = [
    ["Period", (b) => `${MONTHS[b.month - 1].slice(0, 3)} ${b.year}`],
    ["Meals", (b) => b.mealsCount],
    ["Charges", (b) => rupees(b.amount)],
    ["Rebate", (b) => rupees(b.rebate)],
    ["Due", (b) => <strong>{rupees(b.totalDue)}</strong>],
    ["Status", (b) => <Badge status={b.status} />]
  ];
  return (
    <table className="block w-full text-left text-sm tabular-nums md:table">
      <thead className="hidden md:table-header-group">
        <tr className="border-b border-line text-muted">
          {["Student", ...columns.map(([h]) => h)].map((h) => <th key={h} scope="col" className="py-2 pr-3 font-semibold">{h}</th>)}
          <th scope="col"><span className="sr-only">Invoice</span></th>
        </tr>
      </thead>
      <tbody className="block space-y-3 md:table-row-group">
        {rows.map((b) => (
          <tr key={b.id} className="block rounded-xl border border-line p-3 md:table-row md:border-0 md:border-b md:p-0">
            <th scope="row" className="block pb-1 md:table-cell md:py-3 md:pr-3">
              {b.user?.name ?? `Student #${b.userId}`}
              {b.user?.roomNo && <span className="block text-xs font-normal text-muted">Room {b.user.roomNo}</span>}
            </th>
            {columns.map(([h, render]) => (
              <td key={h} className="flex justify-between py-1 md:table-cell md:pr-3">
                <span aria-hidden className="text-muted md:hidden">{h}</span>
                <span>{render(b)}</span>
              </td>
            ))}
            <td className="block pt-2 text-right md:table-cell md:pt-0"><InvoiceButton bill={b} label="PDF" /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
