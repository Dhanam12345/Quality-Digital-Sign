import { useMemo, useState } from "react";
import {
  Routes,
  Route,
  Navigate,
  NavLink,
  useNavigate,
  useLocation,
} from "react-router-dom";
import {
  LayoutDashboard,
  BriefcaseBusiness,
  Users,
  Receipt,
  CalendarDays,
  Boxes,
  BookOpen,
  Printer,
  ChartNoAxesCombined,
  UserCog,
  Settings,
  LogOut,
  Menu,
  Plus,
  Search,
  Bell,
  Eye,
  CheckCircle2,
  Clock3,
  AlertTriangle,
  Truck,
  Package,
  Download,
  MessageCircle,
  LockKeyhole,
  X,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
} from "recharts";
import { useAppStore } from "./store/useAppStore";
import {
  customers,
  printers,
  invoices,
  tallyParties,
  type Role,
  type JobStatus,
} from "./data/mockData";
const money = (n: number) => "₹" + n.toLocaleString("en-IN");
const menu = [
  {
    label: "Dashboard",
    path: "/",
    icon: LayoutDashboard,
    roles: ["Super Admin", "Admin", "Printing Operator", "Delivery Staff"],
  },
  {
    label: "Jobs",
    path: "/jobs",
    icon: BriefcaseBusiness,
    roles: ["Super Admin", "Admin", "Printing Operator", "Delivery Staff"],
  },
  {
    label: "Customers",
    path: "/customers",
    icon: Users,
    roles: ["Super Admin", "Admin"],
  },
  { label: "Billing", path: "/billing", icon: Receipt, roles: ["Super Admin"] },
  {
    label: "Periodic Billing",
    path: "/periodic-billing",
    icon: CalendarDays,
    roles: ["Super Admin"],
  },
  {
    label: "Inventory",
    path: "/inventory",
    icon: Boxes,
    roles: ["Super Admin", "Admin"],
  },
  {
    label: "Tally / Ledger",
    path: "/tally",
    icon: BookOpen,
    roles: ["Super Admin"],
  },
  {
    label: "Printer Performance",
    path: "/printers",
    icon: Printer,
    roles: ["Super Admin", "Admin"],
  },
  {
    label: "Reports",
    path: "/reports",
    icon: ChartNoAxesCombined,
    roles: ["Super Admin", "Admin"],
  },
  { label: "Users", path: "/users", icon: UserCog, roles: ["Super Admin"] },
] as const;
const statuses: JobStatus[] = [
  "Job Entered",
  "Assigned",
  "Accepted",
  "Processing",
  "Finishing",
  "Completed",
  "Delivered",
];
const colors: Record<string, string> = {
  "Job Entered": "bg-slate-100 text-slate-700",
  Assigned: "bg-violet-100 text-violet-700",
  Accepted: "bg-blue-100 text-blue-700",
  Processing: "bg-orange-100 text-orange-700",
  Finishing: "bg-amber-100 text-amber-800",
  Completed: "bg-green-100 text-green-700",
  Delivered: "bg-emerald-100 text-emerald-800",
  Paid: "bg-green-100 text-green-700",
  Unpaid: "bg-red-100 text-red-700",
};
function Badge({ value }: { value: string }) {
  return (
    <span className={`badge ${colors[value] || "bg-slate-100 text-slate-700"}`}>
      {value}
    </span>
  );
}
function App() {
  const { role, loggedIn, setRole, login } = useAppStore();
  const loc = useLocation();
  const [drawer, setDrawer] = useState(false);
  const navigate = useNavigate();
  const allowed = menu.filter((m) =>
    (m.roles as readonly string[]).includes(role),
  );
  if (!loggedIn) return <Login onLogin={login} />;
  const title = menu.find((m) => m.path === loc.pathname)?.label || "Page";
  return (
    <div className="min-h-screen bg-[#f3f6fc]">
      <header className="topbar sticky top-0 z-40 flex items-center justify-between gap-4 bg-[#10264d] px-6 py-3 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <button className="md:hidden" onClick={() => setDrawer(!drawer)}>
            <Menu />
          </button>
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-cyan-300 via-blue-500 to-orange-400 text-lg font-black text-white">
            Q
          </div>
          <div>
            <div className="text-base font-extrabold">
              Quality Digital Signs (Triplicane)
            </div>
            <div className="text-[11px] text-blue-100">
              Job, Billing & Inventory Management System
            </div>
          </div>
        </div>
        <span className="hidden rounded-lg bg-amber-300 px-4 py-2 text-xs font-extrabold text-slate-900 sm:inline">
          Prototype – dummy data
        </span>
        <div className="flex items-center gap-2">
          <span className="role-label text-xs text-blue-100">Switch Role:</span>
          <select
            className="rounded-lg border border-blue-300 bg-white px-3 py-2 text-xs font-bold text-[#10264d]"
            value={role}
            onChange={(e) => {
              setRole(e.target.value as Role);
              navigate("/");
            }}
          >
            {[
              "Super Admin",
              "Admin",
              "Printing Operator",
              "Delivery Staff",
            ].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <button
            className="ml-1 rounded-full p-2 hover:bg-white/10"
            title="Notifications"
          >
            <Bell size={18} />
          </button>
        </div>
      </header>
      <div className="flex">
        <aside className="desktop-sidebar sticky top-[66px] hidden h-[calc(100vh-66px)] w-[230px] shrink-0 flex-col bg-[#10264d] p-4 md:flex">
          <div className="mb-5 rounded-xl border border-white/10 bg-white/5 p-3 text-center">
            <div className="text-sm font-bold">Quality Digital Signs</div>
            <div className="text-xs text-blue-200">
              Print · Create · Deliver
            </div>
          </div>
          <nav className="flex-1 space-y-1">
            {allowed.map((m) => (
              <NavLink
                key={m.path}
                to={m.path}
                end={m.path === "/"}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "active" : ""}`
                }
              >
                <m.icon size={17} />
                {m.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-4 border-t border-white/15 pt-4">
            <button
              onClick={() => useAppStore.setState({ loggedIn: false })}
              className="sidebar-link w-full"
            >
              <LogOut size={17} />
              Logout
            </button>
          </div>
        </aside>
        {drawer && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/50 md:hidden"
            onClick={() => setDrawer(false)}
          >
            <aside
              className="h-full w-72 bg-[#10264d] p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex justify-between text-white">
                <b>Menu</b>
                <button onClick={() => setDrawer(false)}>
                  <X />
                </button>
              </div>
              {allowed.map((m) => (
                <NavLink
                  onClick={() => setDrawer(false)}
                  key={m.path}
                  to={m.path}
                  className="sidebar-link"
                >
                  <m.icon size={17} />
                  {m.label}
                </NavLink>
              ))}
            </aside>
          </div>
        )}
        <main className="main-content min-w-0 flex-1 p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <div className="page-title">{title}</div>
              <div className="mt-1 text-xs text-slate-500">
                Quality Digital Signs · Triplicane, Chennai
              </div>
            </div>
            <div className="text-right text-xs text-slate-500">
              {new Date().toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </div>
          </div>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route
              path="/customers"
              element={
                <Guard allow={["Super Admin", "Admin"]} role={role}>
                  <Customers />
                </Guard>
              }
            />
            <Route
              path="/billing"
              element={
                <Guard allow={["Super Admin"]} role={role}>
                  <Billing />
                </Guard>
              }
            />
            <Route
              path="/periodic-billing"
              element={
                <Guard allow={["Super Admin"]} role={role}>
                  <Periodic />
                </Guard>
              }
            />
            <Route
              path="/inventory"
              element={
                <Guard allow={["Super Admin", "Admin"]} role={role}>
                  <Inventory />
                </Guard>
              }
            />
            <Route
              path="/tally"
              element={
                <Guard allow={["Super Admin"]} role={role}>
                  <Tally />
                </Guard>
              }
            />
            <Route
              path="/printers"
              element={
                <Guard allow={["Super Admin", "Admin"]} role={role}>
                  <Printers />
                </Guard>
              }
            />
            <Route
              path="/reports"
              element={
                <Guard allow={["Super Admin", "Admin"]} role={role}>
                  <Reports />
                </Guard>
              }
            />
            <Route
              path="/users"
              element={
                <Guard allow={["Super Admin"]} role={role}>
                  <UsersPage />
                </Guard>
              }
            />
            <Route path="*" element={<NoAccess />} />
          </Routes>
        </main>
      </div>
      <footer className="border-t border-slate-200 bg-white px-5 py-3 text-center text-[11px] text-slate-500">
        Prototype – dummy data · Role-based access · Responsive shop-floor
        workflow
      </footer>
    </div>
  );
}
function Login({ onLogin }: { onLogin: () => void }) {
  const [user, setUser] = useState("admin");
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-[#10264d] to-[#2365c8] p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl md:grid-cols-2">
        <div className="hidden flex-col justify-between bg-[#10264d] p-10 text-white md:flex">
          <div>
            <div className="mb-8 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-cyan-300 to-orange-400 text-2xl font-black">
              Q
            </div>
            <h1 className="text-3xl font-black">Quality Digital Signs</h1>
            <p className="mt-2 text-blue-200">Triplicane · Chennai</p>
          </div>
          <div className="text-sm text-blue-100">
            Print · Create · Deliver
            <br />
            Job, Billing & Inventory Management
          </div>
        </div>
        <div className="p-8 md:p-12">
          <div className="mb-8 text-center md:text-left">
            <div className="text-2xl font-extrabold">Welcome back</div>
            <p className="mt-1 text-sm text-slate-500">
              Login to continue to your workspace
            </p>
          </div>
          <label className="mb-2 block text-xs font-bold">Username</label>
          <input
            className="field mb-4"
            value={user}
            onChange={(e) => setUser(e.target.value)}
          />
          <label className="mb-2 block text-xs font-bold">Password</label>
          <input
            className="field mb-6"
            type="password"
            defaultValue="demo123"
          />
          <button className="btn btn-primary w-full py-3" onClick={onLogin}>
            Login to Dashboard
          </button>
          <p className="mt-4 text-center text-[11px] text-slate-400">
            Demo login · Choose your role from the top bar
          </p>
        </div>
      </div>
    </div>
  );
}
function Guard({
  allow,
  role,
  children,
}: {
  allow: string[];
  role: Role;
  children: React.ReactNode;
}) {
  return allow.includes(role) ? <>{children}</> : <NoAccess />;
}
function NoAccess() {
  const nav = useNavigate();
  return (
    <div className="card mx-auto mt-16 max-w-lg p-12 text-center">
      <LockKeyhole className="mx-auto mb-4 text-red-500" size={42} />
      <h2 className="text-2xl font-extrabold">No Access</h2>
      <p className="mt-2 text-sm text-slate-500">
        You don't have permission to view this page.
      </p>
      <button className="btn btn-primary mt-6" onClick={() => nav("/")}>
        Go to Dashboard
      </button>
    </div>
  );
}
function Metric({
  label,
  value,
  icon: Icon,
  tone = "blue",
}: {
  label: string;
  value: string | number;
  icon: any;
  tone?: string;
}) {
  const tones: Record<string, string> = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-green-50 text-green-600",
    orange: "bg-orange-50 text-orange-600",
    purple: "bg-violet-50 text-violet-600",
    red: "bg-red-50 text-red-600",
  };
  return (
    <div className="metric flex items-center gap-3">
      <div
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tones[tone]}`}
      >
        <Icon size={22} />
      </div>
      <div>
        <div className="metric-label">{label}</div>
        <div className="metric-value">{value}</div>
      </div>
    </div>
  );
}
function Dashboard() {
  const { role, jobs, stock } = useAppStore();
  const financial = role === "Super Admin";
  const visible = jobs
    .filter(
      (j) =>
        role !== "Printing Operator" || ["Ravi", "Kumar"].includes(j.operator),
    )
    .filter((j) => role !== "Delivery Staff" || j.status === "Completed");
  const counts = [
    ["Total Jobs", visible.length, BriefcaseBusiness, "blue"],
    [
      "Completed",
      visible.filter(
        (j) => j.status === "Completed" || j.status === "Delivered",
      ).length,
      CheckCircle2,
      "green",
    ],
    [
      "In Progress",
      visible.filter((j) => ["Processing", "Finishing"].includes(j.status))
        .length,
      Clock3,
      "orange",
    ],
    [
      "Delivered",
      visible.filter((j) => j.status === "Delivered").length,
      Truck,
      "purple",
    ],
  ] as const;
  const chart = [
    { day: "Mon", m1: 8, m2: 6, m3: 9, m4: 5 },
    { day: "Tue", m1: 10, m2: 7, m3: 8, m4: 6 },
    { day: "Wed", m1: 9, m2: 10, m3: 12, m4: 6 },
    { day: "Thu", m1: 11, m2: 9, m3: 10, m4: 7 },
    { day: "Fri", m1: 13, m2: 12, m3: 11, m4: 6 },
    { day: "Sat", m1: 10, m2: 9, m3: 8, m4: 5 },
    { day: "Sun", m1: 7, m2: 8, m3: 6, m4: 4 },
  ];
  return (
    <div className="space-y-5">
      <div className="metric-grid grid grid-cols-2 gap-3 xl:grid-cols-4">
        {counts.map(([label, value, icon, tone]) => (
          <Metric
            key={label}
            label={label}
            value={value}
            icon={icon}
            tone={tone}
          />
        ))}
      </div>
      {financial && (
        <div className="metric-grid grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Metric
            label="Today's Jobs"
            value="5"
            icon={CalendarDays}
            tone="purple"
          />
          <Metric
            label="Revenue (This Month)"
            value={money(148500)}
            icon={Receipt}
            tone="green"
          />
          <Metric
            label="Outstanding"
            value={money(42000)}
            icon={AlertTriangle}
            tone="red"
          />
          <Metric
            label="Low Stock Alerts"
            value={stock.filter((s) => s.balance < s.threshold).length}
            icon={Package}
            tone="orange"
          />
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold">Printer Productivity</h3>
            <span className="text-xs text-slate-400">This week</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" />
                <XAxis dataKey="day" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Legend />
                <Line dataKey="m1" name="M1" stroke="#1264ed" strokeWidth={2} />
                <Line dataKey="m2" name="M2" stroke="#16a36a" strokeWidth={2} />
                <Line dataKey="m3" name="M3" stroke="#f59e0b" strokeWidth={2} />
                <Line dataKey="m4" name="M4" stroke="#8b5cf6" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-4">
          <h3 className="mb-4 font-bold">
            {financial ? "Top Customers" : "Current Work Queue"}
          </h3>
          {(financial
            ? customers.slice(0, 5).map((c) => c.name)
            : visible.slice(0, 5).map((j) => j.id + " · " + j.customer)
          ).map((x, i) => (
            <div
              className="flex items-center justify-between border-b border-slate-100 py-3 text-xs"
              key={i}
            >
              <span className="font-semibold">{x}</span>
              <span className="text-slate-500">
                {financial ? `${28 - i * 3} Jobs` : "Open"}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold">Recent Jobs</h3>
          <span className="text-xs text-slate-500">
            {visible.length} records
          </span>
        </div>
        <JobTable jobs={visible.slice(0, 7)} showMoney={financial} />
      </div>
    </div>
  );
}
function JobTable({
  jobs,
  showMoney = false,
  onSelect,
}: {
  jobs: any[];
  showMoney?: boolean;
  onSelect?: (job: any) => void;
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Job ID</th>
            <th>Customer</th>
            <th>Product</th>
            <th>Size / Qty</th>
            <th>Status</th>
            <th>Printer</th>
            <th>Due Date</th>
            {showMoney && <th>Amount</th>}
            {onSelect && <th>Action</th>}
          </tr>
        </thead>
        <tbody>
          {jobs.map((j) => (
            <tr key={j.id}>
              <td className="font-bold text-blue-700">{j.id}</td>
              <td>{j.customer}</td>
              <td>{j.product}</td>
              <td>
                {j.size} / {j.qty}
              </td>
              <td>
                <Badge value={j.status} />
              </td>
              <td>{j.printer}</td>
              <td>{j.due}</td>
              {showMoney && <td className="font-bold">{money(j.price)}</td>}
              {onSelect && (
                <td>
                  <button className="btn btn-light" onClick={() => onSelect(j)}>
                    View / Update
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Jobs() {
  const { role, jobs, addJob, updateStatus } = useAppStore();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All Status");
  const [show, setShow] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [customer, setCustomer] = useState(customers[0].name);
  const [product, setProduct] = useState("Flex");
  const [size, setSize] = useState("10x5 ft");
  const [qty, setQty] = useState(1);
  const [printer, setPrinter] = useState(printers[0].name);
  const [due, setDue] = useState("2026-12-05");
  const [notes, setNotes] = useState("");
  const isOperator = role === "Printing Operator",
    isDelivery = role === "Delivery Staff",
    isSuper = role === "Super Admin";
  const filtered = jobs.filter(
    (j) =>
      (!isOperator || j.operator === "Ravi") &&
      (!isDelivery || j.status === "Completed") &&
      (status === "All Status" || j.status === status) &&
      `${j.customer} ${j.id}`.toLowerCase().includes(query.toLowerCase()),
  );
  const create = () => {
    addJob({
      id: `QDS-2026-${String(jobs.length + 1).padStart(4, "0")}`,
      customer,
      product,
      size,
      qty,
      printer,
      due: due.split("-").reverse().join("-"),
      date: new Date().toLocaleDateString("en-GB"),
      status: "Assigned",
      extras: "None",
      notes,
      operator: "Ravi",
      price: qty * 5000,
    });
    setShow(false);
  };
  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex min-w-[220px] flex-1 items-center gap-2">
          <Search size={17} className="text-slate-400" />
          <input
            className="field"
            placeholder="Search by customer or Job ID..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          className="field w-auto"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {["All Status", ...statuses].map((s) => (
            <option>{s}</option>
          ))}
        </select>
        {!isOperator && !isDelivery && (
          <button className="btn btn-primary" onClick={() => setShow(true)}>
            <Plus size={16} />
            New Job
          </button>
        )}
      </div>
      <div className="card p-4">
        <JobTable
          jobs={filtered}
          showMoney={isSuper}
          onSelect={(j) => setSelected(j)}
        />
      </div>
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between">
              <h3 className="text-lg font-bold">{selected.id}</h3>
              <button onClick={() => setSelected(null)}>
                <X />
              </button>
            </div>
            <p className="my-3 text-sm">
              {selected.customer} · {selected.product} · {selected.size}
            </p>
            {isSuper && (
              <div className="mb-4 rounded-xl bg-blue-50 p-3 text-sm">
                <b>Pricing Panel</b>
                <div className="mt-1 flex justify-between">
                  <span>Base price</span>
                  <b>{money(selected.price)}</b>
                </div>
                <div className="flex justify-between">
                  <span>Extras ({selected.extras})</span>
                  <span>{money(500)}</span>
                </div>
                <div className="mt-2 flex justify-between border-t border-blue-100 pt-2 font-extrabold">
                  <span>Total</span>
                  <span>{money(selected.price + 500)}</span>
                </div>
              </div>
            )}
            <div className="mb-4 flex flex-wrap gap-2">
              {statuses.map((s) => (
                <Badge value={s} />
              ))}
            </div>
            <label className="mb-2 block text-xs font-bold">
              Update job status
            </label>
            <select
              className="field"
              value={selected.status}
              onChange={(e) => {
                updateStatus(selected.id, e.target.value as JobStatus);
                setSelected({ ...selected, status: e.target.value });
              }}
            >
              {(isOperator
                ? statuses.slice(2, 6)
                : isDelivery
                  ? ["Delivered"]
                  : statuses
              ).map((s) => (
                <option>{s}</option>
              ))}
            </select>
            <button
              className="btn btn-light mt-4"
              onClick={() => setSelected(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}
      {show && (
        <div className="modal-backdrop" onClick={() => setShow(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex justify-between">
              <h3 className="text-lg font-bold">Create New Job</h3>
              <button onClick={() => setShow(false)}>
                <X />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-bold">
                Customer
                <select
                  className="field mt-1"
                  value={customer}
                  onChange={(e) => setCustomer(e.target.value)}
                >
                  {customers.map((c) => (
                    <option>{c.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-bold">
                Product Type
                <select
                  className="field mt-1"
                  value={product}
                  onChange={(e) => setProduct(e.target.value)}
                >
                  {[
                    "Flex",
                    "Banner",
                    "Vinyl",
                    "Signage",
                    "Sunboard",
                    "One-way Vision",
                  ].map((p) => (
                    <option>{p}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-bold">
                Size
                <input
                  className="field mt-1"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                />
              </label>
              <label className="text-xs font-bold">
                Quantity
                <input
                  className="field mt-1"
                  type="number"
                  min="1"
                  value={qty}
                  onChange={(e) => setQty(+e.target.value)}
                />
              </label>
              <label className="text-xs font-bold">
                Assign Printer
                <select
                  className="field mt-1"
                  value={printer}
                  onChange={(e) => setPrinter(e.target.value)}
                >
                  {printers.map((p) => (
                    <option>{p.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-bold">
                Due Date
                <input
                  className="field mt-1"
                  type="date"
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                />
              </label>
              <label className="text-xs font-bold sm:col-span-2">
                Notes
                <textarea
                  className="field mt-1"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
            </div>
            <button className="btn btn-primary mt-5 w-full" onClick={create}>
              Create Job
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Customers() {
  const [q, setQ] = useState("");
  const [active, setActive] = useState<any>(null);
  const [showForm, setShowForm] = useState(false);
  const [customerList, setCustomerList] = useState(customers);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gst, setGst] = useState("");
  const [type, setType] = useState("Regular");
  const [periodic, setPeriodic] = useState(false);
  const [address, setAddress] = useState("");

  const list = customerList.filter((c) =>
    c.name.toLowerCase().includes(q.toLowerCase()),
  );

  const saveCustomer = () => {
    if (!name.trim() || !phone.trim() || !address.trim()) {
      alert("Please enter Name, Phone and Address");
      return;
    }

    const newCustomer = {
      name,
      phone,
      gst,
      type,
      periodic,
      address,
    };

    setCustomerList([...customerList, newCustomer]);

    setName("");
    setPhone("");
    setGst("");
    setType("Regular");
    setPeriodic(false);
    setAddress("");
    setShowForm(false);

    alert("Customer added successfully!");
  };

  return (
    <div className="space-y-4">
      <div className="card flex items-center gap-2 p-4">
        <Search size={17} />
        <input
          className="field"
          placeholder="Search customers..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />

        <button className="btn btn-primary" onClick={() => setShowForm(true)}>
          <Plus size={15} /> Add Customer
        </button>
      </div>

      <div className="card p-4">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>GST No.</th>
                <th>Type</th>
                <th>Periodic Billing</th>
                <th>Address</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {list.map((c) => (
                <tr key={c.name}>
                  <td className="font-bold">{c.name}</td>
                  <td>{c.phone}</td>
                  <td>{c.gst || "Non-GST"}</td>
                  <td>{c.type}</td>
                  <td>
                    <Badge value={c.periodic ? "Yes" : "No"} />
                  </td>
                  <td>{c.address}</td>
                  <td>
                    <button
                      className="btn btn-light"
                      onClick={() => setActive(c)}
                    >
                      <Eye size={14} /> View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="mb-4 flex justify-between">
              <h3 className="text-lg font-bold">Add New Customer</h3>
              <button onClick={() => setShowForm(false)}>
                <X />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-bold">
                Customer Name *
                <input
                  className="field mt-1"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>

              <label className="text-xs font-bold">
                Phone Number *
                <input
                  className="field mt-1"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </label>

              <label className="text-xs font-bold">
                GST Number
                <input
                  className="field mt-1"
                  value={gst}
                  onChange={(e) => setGst(e.target.value)}
                />
              </label>

              <label className="text-xs font-bold">
                Customer Type
                <select
                  className="field mt-1"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                >
                  <option>Regular</option>
                  <option>One-time</option>
                </select>
              </label>

              <label className="text-xs font-bold sm:col-span-2">
                Address *
                <input
                  className="field mt-1"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </label>

              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  checked={periodic}
                  onChange={(e) => setPeriodic(e.target.checked)}
                />
                Enable Periodic Billing
              </label>
            </div>

            <div className="mt-5 flex gap-2">
              <button className="btn btn-primary flex-1" onClick={saveCustomer}>
                Save Customer
              </button>

              <button
                className="btn btn-light"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {active && (
        <div className="modal-backdrop" onClick={() => setActive(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between">
              <h3 className="text-lg font-bold">{active.name}</h3>
              <button onClick={() => setActive(null)}>
                <X />
              </button>
            </div>
            <p className="mt-3 text-sm">
              {active.phone} · {active.address}
            </p>
            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm">
              GST: {active.gst || "Not registered"}
              <br />
              Customer Type: {active.type}
              <br />
              Periodic Billing: {active.periodic ? "Enabled" : "Disabled"}
            </div>
            <h4 className="mt-4 font-bold">Job History</h4>
            <p className="mt-1 text-xs text-slate-500">
              Recent jobs and delivery records are available in the Jobs module.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function Billing() {
  const [filter, setFilter] = useState("All");
  const rows = invoices.filter(
    (i) => filter === "All" || (filter === "GST" ? i.gst : !i.gst),
  );
  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h3 className="font-bold">Invoices</h3>
          <p className="text-xs text-slate-500">
            GST and Non-GST invoice series
          </p>
        </div>
        <div className="flex gap-2">
          <select
            className="field w-auto"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option>All</option>
            <option>GST</option>
            <option>Non-GST</option>
          </select>
          <button
            className="btn btn-primary"
            onClick={() =>
              alert(
                "Invoice wizard preview: select a customer and completed jobs to generate a bill.",
              )
            }
          >
            <Plus size={15} />
            Create Invoice
          </button>
        </div>
      </div>
      <div className="card p-4">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Bill No.</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Series</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr>
                  <td className="font-bold text-blue-700">{i.no}</td>
                  <td>{i.date}</td>
                  <td>{i.customer}</td>
                  <td>{i.gst ? "GST" : "Non-GST"}</td>
                  <td className="font-bold">{money(i.amount)}</td>
                  <td>
                    <Badge value={i.status} />
                  </td>
                  <td>
                    <button
                      className="btn btn-light"
                      onClick={() => window.print()}
                    >
                      Print
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
function Periodic() {
  const [customer, setCustomer] = useState(
    customers.find((c) => c.periodic)!.name,
  );
  const [paid, setPaid] = useState("20000");
  const amount = 48000;
  return (
    <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
      <div className="card p-5">
        <h3 className="mb-4 font-bold">Generate Periodic Bill</h3>
        <label className="text-xs font-bold">
          Periodic customer
          <select
            className="field mt-1"
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
          >
            {customers
              .filter((c) => c.periodic)
              .map((c) => (
                <option>{c.name}</option>
              ))}
          </select>
        </label>
        <div className="my-4 rounded-xl bg-blue-50 p-4 text-sm">
          <div className="font-bold">Billing period</div>
          <div className="mt-1">01-Oct-2026 to 30-Nov-2026</div>
          <p className="mt-2 text-xs text-slate-500">
            Period is calculated from the customer's last payment date.
          </p>
        </div>
        <h4 className="mb-2 font-bold">Day-wise job items</h4>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Job ID</th>
                <th>Particulars</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>05-11-2026</td>
                <td>QDS-0020</td>
                <td>Flex 10x5</td>
                <td>{money(8000)}</td>
              </tr>
              <tr>
                <td>20-11-2026</td>
                <td>QDS-0021</td>
                <td>Banner 8x4</td>
                <td>{money(10000)}</td>
              </tr>
              <tr>
                <td>27-11-2026</td>
                <td>QDS-0024</td>
                <td>Vinyl 6x3</td>
                <td>{money(30000)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex justify-between font-extrabold">
          <span>Period Total</span>
          <span>{money(amount)}</span>
        </div>
        <button
          className="btn btn-primary mt-4 w-full"
          onClick={() => alert("Consolidated bill generated (mock).")}
        >
          Generate Consolidated Bill
        </button>
      </div>
      <div className="card p-5">
        <h3 className="font-bold">Record Payment</h3>
        <p className="mt-1 text-xs text-slate-500">{customer}</p>
        <div className="my-4 rounded-xl bg-slate-50 p-4">
          <div className="flex justify-between text-sm">
            <span>Period total</span>
            <b>{money(amount)}</b>
          </div>
          <div className="mt-2 flex justify-between text-sm">
            <span>Paid till date</span>
            <b>{money(20000)}</b>
          </div>
          <div className="mt-2 flex justify-between text-sm">
            <span>Outstanding</span>
            <b className="text-red-600">{money(28000)}</b>
          </div>
        </div>
        <label className="text-xs font-bold">
          Payment received
          <input
            className="field mt-1"
            value={paid}
            onChange={(e) => setPaid(e.target.value)}
            type="number"
          />
        </label>
        <label className="mt-3 block text-xs font-bold">
          Payment status
          <select className="field mt-1">
            <option>Partial</option>
            <option>Paid</option>
            <option>Outstanding</option>
          </select>
        </label>
        <button
          className="btn btn-primary mt-4 w-full"
          onClick={() =>
            alert(`Payment of ${money(+paid || 0)} recorded (mock).`)
          }
        >
          Record Payment
        </button>
      </div>
    </div>
  );
}
function Inventory() {
  const { stock, addStock, consumeStock } = useAppStore();
  const [tab, setTab] = useState("Stock");
  const [item, setItem] = useState(1);
  const [qty, setQty] = useState(1);
  const [job, setJob] = useState("QDS-2026-0025");
  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h3 className="font-bold">Inventory Management</h3>
          <p className="text-xs text-slate-500">
            Track materials and consumption
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {["Stock", "Add Incoming", "Record Usage", "Bulk Upload"].map((t) => (
            <button
              onClick={() => setTab(t)}
              className={`btn ${tab === t ? "btn-primary" : "btn-light"}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      {tab === "Stock" ? (
        <div className="card p-4">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Current Balance</th>
                  <th>Threshold</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {stock.map((s) => (
                  <tr>
                    <td className="font-bold">{s.name}</td>
                    <td>
                      {s.balance} {s.unit}
                    </td>
                    <td>
                      {s.threshold} {s.unit}
                    </td>
                    <td>
                      <Badge
                        value={s.balance < s.threshold ? "Low Stock" : "OK"}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === "Bulk Upload" ? (
        <div className="card p-8 text-center">
          <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-2xl bg-blue-50 text-blue-600">
            <Download size={30} />
          </div>
          <h3 className="font-bold">Bulk Upload Inventory</h3>
          <p className="my-2 text-sm text-slate-500">
            Drag and drop CSV / Excel file here or browse files
          </p>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            className="mx-auto block max-w-full text-sm"
          />
          <button
            className="btn btn-primary mt-4"
            onClick={() => alert("Preview ready. Rows validated in mock mode.")}
          >
            Preview & Import
          </button>
          <p className="mt-4 text-xs text-blue-600">Download CSV template</p>
        </div>
      ) : (
        <div className="card max-w-xl p-5">
          <h3 className="mb-4 font-bold">{tab}</h3>
          <label className="text-xs font-bold">
            Stock Item
            <select
              className="field mt-1"
              value={item}
              onChange={(e) => setItem(+e.target.value)}
            >
              {stock.map((s) => (
                <option value={s.id}>{s.name}</option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-xs font-bold">
            Quantity
            <input
              className="field mt-1"
              type="number"
              min="1"
              value={qty}
              onChange={(e) => setQty(+e.target.value)}
            />
          </label>
          {tab === "Record Usage" && (
            <label className="mt-3 block text-xs font-bold">
              Job ID
              <input
                className="field mt-1"
                value={job}
                onChange={(e) => setJob(e.target.value)}
              />
            </label>
          )}
          <button
            className="btn btn-primary mt-4 w-full"
            onClick={() => {
              tab === "Add Incoming"
                ? addStock(item, qty)
                : consumeStock(item, qty);
              alert(`${tab} saved.`);
            }}
          >
            Save Transaction
          </button>
        </div>
      )}
      <div className="card p-4">
        <h3 className="mb-3 font-bold">Recent Stock Transactions</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Item</th>
                <th>Transaction</th>
                <th>Qty</th>
                <th>Reference</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>02-12-2026</td>
                <td>Flex Roll (36")</td>
                <td>Incoming</td>
                <td>+10 m</td>
                <td>PO-102</td>
              </tr>
              <tr>
                <td>01-12-2026</td>
                <td>Solvent Ink</td>
                <td>Consumed</td>
                <td>-2 L</td>
                <td>QDS-2026-0025</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
function Tally() {
  const [party, setParty] = useState(tallyParties[0]);
  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h3 className="font-bold">Tally / B2B Ledger</h3>
          <p className="text-xs text-slate-500">
            Party-wise ledger with running balance
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => alert("Manual ledger entry form (mock).")}
        >
          <Plus size={15} />
          Manual Entry
        </button>
      </div>
      <div className="card p-5">
        <label className="text-xs font-bold">
          Select Party
          <select
            className="field mt-1 max-w-md"
            value={party}
            onChange={(e) => setParty(e.target.value)}
          >
            {tallyParties.map((p) => (
              <option>{p}</option>
            ))}
          </select>
        </label>
        <div className="my-4 flex flex-wrap items-center justify-between rounded-xl bg-red-50 p-4">
          <span className="font-bold">{party}</span>
          <span className="font-extrabold text-red-600">
            Outstanding Balance: {money(42000)}
          </span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Particulars</th>
                <th>Debit</th>
                <th>Credit</th>
                <th>Balance</th>
                <th>Tag</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>01-12-2026</td>
                <td>From Job QDS-0024</td>
                <td>{money(12000)}</td>
                <td>—</td>
                <td>{money(42000)}</td>
                <td>
                  <Badge value="From Job/Bill" />
                </td>
              </tr>
              <tr>
                <td>15-11-2026</td>
                <td>Payment Received</td>
                <td>—</td>
                <td>{money(5000)}</td>
                <td>{money(30000)}</td>
                <td>
                  <Badge value="Manual" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
function Printers() {
  const [period, setPeriod] = useState("This Month");
  const data = printers.map((p, i) => ({
    ...p,
    week: [12, 10, 8, 6][i],
    month: p.completed,
  }));
  return (
    <div className="space-y-4">
      <div className="card flex items-center justify-between p-4">
        <div>
          <h3 className="font-bold">Printer Performance</h3>
          <p className="text-xs text-slate-500">
            Completed jobs and turnaround time
          </p>
        </div>
        <select
          className="field w-auto"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          <option>Today</option>
          <option>This Week</option>
          <option>This Month</option>
        </select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {printers.map((p) => (
          <Metric
            label={p.name}
            value={`${p.completed} Jobs`}
            icon={Printer}
            tone="blue"
          />
        ))}
      </div>
      <div className="card p-5">
        <h3 className="mb-4 font-bold">Completed Jobs by Machine</h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" fontSize={11} />
              <YAxis />
              <Tooltip />
              <Bar dataKey="completed" fill="#1264ed" radius={[7, 7, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="card p-4">
        <h3 className="mb-3 font-bold">Printer Leaderboard</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Machine</th>
                <th>Operator</th>
                <th>Jobs Completed</th>
                <th>Avg. Turnaround</th>
              </tr>
            </thead>
            <tbody>
              {printers.map((p, i) => (
                <tr>
                  <td>#{i + 1}</td>
                  <td className="font-bold">{p.name}</td>
                  <td>{p.operator}</td>
                  <td>{p.completed}</td>
                  <td>{p.avg}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
function Reports() {
  const { role, jobs } = useAppStore();
  const [report, setReport] = useState("Jobs");
  const types =
    role === "Super Admin"
      ? [
          "Jobs",
          "Billing",
          "Inventory",
          "Customers",
          "Tally",
          "Printer Performance",
        ]
      : ["Jobs", "Inventory", "Customers", "Printer Performance"];
  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-end gap-3 p-4">
        <label className="text-xs font-bold">
          Report Type
          <select
            className="field mt-1"
            value={report}
            onChange={(e) => setReport(e.target.value)}
          >
            {types.map((t) => (
              <option>{t}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold">
          From
          <input className="field mt-1" type="date" defaultValue="2026-11-01" />
        </label>
        <label className="text-xs font-bold">
          To
          <input className="field mt-1" type="date" defaultValue="2026-12-02" />
        </label>
        <button
          className="btn btn-light"
          onClick={() => alert("CSV export prepared (mock).")}
        >
          <Download size={15} />
          Export CSV
        </button>
        <button
          className="btn btn-light"
          onClick={() => alert("PDF export prepared (mock).")}
        >
          Export PDF
        </button>
      </div>
      <div className="card p-4">
        <h3 className="mb-3 font-bold">{report} Report</h3>
        {report === "Jobs" ? (
          <JobTable
            jobs={jobs.slice(0, 15)}
            showMoney={role === "Super Admin"}
          />
        ) : (
          <div className="py-12 text-center text-sm text-slate-500">
            {report} report preview · Filtered dummy data will appear here.
          </div>
        )}
      </div>
    </div>
  );
}
function UsersPage() {
  const [users, setUsers] = useState([
    { name: "Owner", role: "Super Admin", status: "Active" },
    { name: "Front Desk", role: "Admin", status: "Active" },
    { name: "Ravi", role: "Printing Operator", status: "Active" },
    { name: "Kumar", role: "Printing Operator", status: "Active" },
    { name: "Ramesh", role: "Delivery Staff", status: "Active" },
  ]);
  return (
    <div className="space-y-4">
      <div className="card flex items-center justify-between p-4">
        <div>
          <h3 className="font-bold">User Management</h3>
          <p className="text-xs text-slate-500">Manage user roles and access</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() =>
            setUsers([
              ...users,
              {
                name: `New User ${users.length}`,
                role: "Admin",
                status: "Active",
              },
            ])
          }
        >
          <Plus size={15} />
          Add User
        </button>
      </div>
      <div className="card p-4">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u, i) => (
                <tr>
                  <td className="font-bold">{u.name}</td>
                  <td>
                    <select
                      className="field max-w-52"
                      value={u.role}
                      onChange={(e) =>
                        setUsers(
                          users.map((x, j) =>
                            j === i ? { ...x, role: e.target.value } : x,
                          ),
                        )
                      }
                    >
                      {[
                        "Super Admin",
                        "Admin",
                        "Printing Operator",
                        "Delivery Staff",
                      ].map((r) => (
                        <option>{r}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <Badge value={u.status} />
                  </td>
                  <td>
                    <button
                      className="btn btn-light"
                      onClick={() => alert("User details (mock).")}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card p-4">
        <h3 className="mb-3 font-bold">Global Audit Log</h3>
        <div className="space-y-3 text-xs">
          <p>
            <b>02-Dec-2026 10:25 AM</b> · Ravi changed QDS-2026-0025 to
            Processing
          </p>
          <p>
            <b>02-Dec-2026 09:45 AM</b> · Admin assigned QDS-2026-0025 to HP
            Latex 360
          </p>
          <p>
            <b>01-Dec-2026 04:10 PM</b> · Super Admin updated price for
            QDS-2026-0024
          </p>
        </div>
      </div>
    </div>
  );
}
export default App;
