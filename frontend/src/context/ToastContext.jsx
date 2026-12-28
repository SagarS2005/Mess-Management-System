/* oxlint-disable react/only-export-components */
import { createContext, useCallback, useContext, useState } from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { errorMessage } from "../api/client";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (type, message) => {
      const id = crypto.randomUUID?.() ?? String(Math.random());
      setToasts((list) => [...list.slice(-2), { id, type, message }]);
      // Errors stay until dismissed; they usually need to be read.
      if (type === "success") setTimeout(() => dismiss(id), 4000);
    },
    [dismiss]
  );

  const success = useCallback((message) => push("success", message), [push]);
  const failure = useCallback((error) => push("error", errorMessage(error)), [push]);

  return (
    <ToastContext.Provider value={{ success, failure }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-20 z-50 flex flex-col items-center gap-2 md:inset-x-auto md:right-6 md:bottom-6 md:items-end">
        {toasts.map((t) => (
          <div key={t.id} role={t.type === "error" ? "alert" : "status"} className="toast-enter pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-surface p-3 text-sm shadow-lg">
            {t.type === "success" ? <CircleCheck aria-hidden className="mt-2.5 size-5 shrink-0 text-brand" /> : <CircleAlert aria-hidden className="mt-2.5 size-5 shrink-0 text-danger" />}
            <p className="flex-1 py-2.5">{t.message}</p>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-subtle">
              <X aria-hidden className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
