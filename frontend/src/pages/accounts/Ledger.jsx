import { useState } from "react";
import { Receipt, Search } from "lucide-react";
import { useApi } from "../../api/useApi";
import { Card, Empty, Field, PageHeader, Query, Segmented, Stat } from "../../components/ui";
import BillTable from "../../components/BillTable";
import { rupees } from "../../lib/format";

export default function Ledger() {
  const bills = useApi("/billing/all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");

  return (
    <>
      <PageHeader title="Ledger" description="Every generated bill and whether it has been paid." />
      <Query query={bills} empty={<Empty icon={Receipt} title="No bills yet">Run billing to create the first ones.</Empty>}>
        {(all) => {
          const total = (s) => all.filter((b) => b.status === s).reduce((sum, b) => sum + Number(b.totalDue), 0);
          const q = search.trim().toLowerCase();
          const rows = all.filter((b) => (status === "all" || b.status === status) && (!q || `${b.user?.name} ${b.user?.roomNo ?? ""}`.toLowerCase().includes(q)));
          return (
            <>
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <Stat label="Collected" value={rupees(total("PAID"))} />
                <Stat label="Outstanding" value={rupees(total("PENDING"))} />
              </div>
              <Card>
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <Field label="Search by name or room" className="w-full sm:w-72">
                    {(id) => (
                      <div className="relative">
                        <Search aria-hidden className="absolute top-3.5 left-3 size-4 text-muted" />
                        <input id={id} type="search" className="input !pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
                      </div>
                    )}
                  </Field>
                  <Segmented label="Payment status" value={status} onChange={setStatus} options={[{ id: "all", label: "All" }, { id: "PENDING", label: "Pending" }, { id: "PAID", label: "Paid" }]} />
                </div>
                {rows.length ? <BillTable rows={rows} /> : <Empty title="No bills match" />}
              </Card>
            </>
          );
        }}
      </Query>
    </>
  );
}
