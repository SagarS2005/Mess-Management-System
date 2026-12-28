import { useState } from "react";
import { Download } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { Button } from "./ui";

export default function InvoiceButton({ bill, label = "Invoice" }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const res = await api.get(`/billing/invoice/${bill.id}`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `invoice-${bill.year}-${bill.month}-${bill.id}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      // With responseType "blob" the JSON error body arrives as a blob too.
      if (err.response?.data instanceof Blob) {
        try { err.response.data = JSON.parse(await err.response.data.text()); } catch { /* keep the fallback message */ }
      }
      toast.failure(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="secondary" busy={busy} onClick={download} aria-label={`Download invoice ${bill.id}`}>
      <Download aria-hidden className="size-4" /> {label}
    </Button>
  );
}
