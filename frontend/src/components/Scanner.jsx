import { useEffect, useRef, useState } from "react";

/** Camera QR reader. The library is imported only when the camera is switched on. */
export default function Scanner({ onScan }) {
  const [error, setError] = useState("");
  const handler = useRef(onScan);
  useEffect(() => {
    handler.current = onScan;
  }, [onScan]);

  useEffect(() => {
    let scanner;
    let cancelled = false;
    let last = { text: "", at: 0 };

    const started = import("html5-qrcode").then(async ({ Html5Qrcode }) => {
      if (cancelled) return;
      scanner = new Html5Qrcode("qr-reader");
      await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 230, height: 230 } }, (text) => {
        // The library fires on every frame; without this one pass would be submitted many times a second.
        if (text === last.text && Date.now() - last.at < 4000) return;
        last = { text, at: Date.now() };
        handler.current(text);
      });
    });
    started.catch(() => setError("Camera unavailable. Allow camera access, or paste the pass code below."));

    return () => {
      cancelled = true;
      started.then(() => scanner?.stop()).then(() => scanner?.clear()).catch(() => {});
    };
  }, []);

  return error ? (
    <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm">{error}</p>
  ) : (
    <div id="qr-reader" className="mx-auto max-w-sm overflow-hidden rounded-xl bg-subtle" />
  );
}
