import { lazy, Suspense, useSyncExternalStore } from "react";
import { CalendarDays, ClipboardList, LoaderCircle, MessageSquareWarning, QrCode, Receipt, ScanLine, Scale, UtensilsCrossed, Vote, Calculator } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import AppShell from "./components/AppShell";
import Landing from "./pages/Landing";

const page = (load) => lazy(load);
const ComplaintQueue = page(() => import("./pages/ComplaintQueue"));
const Counter = page(() => import("./pages/Counter"));

// The whole information architecture: which role sees which pages. The first one is the home page.
const PAGES = {
  STUDENT: [
    { id: "today", label: "Meals", icon: UtensilsCrossed, view: page(() => import("./pages/student/Today")) },
    { id: "pass", label: "Pass", icon: QrCode, view: page(() => import("./pages/student/Pass")) },
    { id: "poll", label: "Poll", icon: Vote, view: page(() => import("./pages/student/Poll")) },
    { id: "complaints", label: "Complaints", icon: MessageSquareWarning, view: page(() => import("./pages/student/Complaints")) },
    { id: "bills", label: "Bills", icon: Receipt, view: page(() => import("./pages/student/Bills")) }
  ],
  MANAGER: [
    { id: "counter", label: "Counter", icon: ScanLine, view: Counter },
    { id: "menu", label: "Menu", icon: ClipboardList, view: page(() => import("./pages/manager/MenuEditor")) },
    { id: "poll", label: "Poll", icon: Vote, view: page(() => import("./pages/manager/Poll")) },
    { id: "waste", label: "Waste", icon: Scale, view: page(() => import("./pages/manager/Wastage")) },
    { id: "complaints", label: "Complaints", icon: MessageSquareWarning, view: ComplaintQueue }
  ],
  WARDEN: [
    { id: "complaints", label: "Complaints", icon: MessageSquareWarning, view: ComplaintQueue },
    { id: "leaves", label: "Leaves", icon: CalendarDays, view: page(() => import("./pages/warden/Leaves")) },
    { id: "counter", label: "Counter", icon: ScanLine, view: Counter }
  ],
  ACCOUNTS: [
    { id: "billing", label: "Billing run", icon: Calculator, view: page(() => import("./pages/accounts/BillingRun")) },
    { id: "ledger", label: "Ledger", icon: Receipt, view: page(() => import("./pages/accounts/Ledger")) }
  ]
};

const subscribeHash = (notify) => {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
};

const Spinner = () => (
  <div role="status" aria-label="Loading" className="grid min-h-[40dvh] place-items-center">
    <LoaderCircle aria-hidden className="size-8 animate-spin text-brand" />
  </div>
);

function Root() {
  const { user, loading } = useAuth();
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash);

  if (loading) return <Spinner />;
  if (!user) return <Landing />;

  const pages = PAGES[user.role];
  const current = pages.find((p) => hash === `#/${p.id}`) ?? pages[0];
  const View = current.view;

  return (
    <AppShell pages={pages} activeId={current.id}>
      <Suspense fallback={<Spinner />}>
        <View />
      </Suspense>
    </AppShell>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <Root />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
