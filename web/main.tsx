import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, useLocation, useNavigate, Link } from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import * as I from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import { api, C, initials } from "./shared";
import { title, singular, Row, fields } from "./model";
const Dashboard = React.lazy(() => import("./Dashboard"));
import { Records, Detail, Editor, Calendar } from "./Records";
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});
const icons = {
  dashboard: I.LayoutDashboard,
  leads: I.UsersRound,
  contacts: I.ContactRound,
  companies: I.Building2,
  deals: I.Handshake,
  tasks: I.ListChecks,
  calendar: I.CalendarDays,
  emails: I.Mail,
  campaigns: I.Megaphone,
  "automation-rules": I.Workflow,
  analytics: I.ChartNoAxesCombined,
  reports: I.FileChartColumn,
  settings: I.Settings,
};
function Logo() {
  return (
    <div className="logo">
      <b>
        <I.Layers3 size={24} />
      </b>
      SmartCRM
    </div>
  );
}
function Login({ reload }) {
  const demo = useQuery({
    queryKey: ["health"],
    queryFn: () => api.get("health").then((r) => r.data.demo),
  });
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm();
  const [error, set] = useState("");
  return (
    <main className="login">
      <aside>
        <Logo />
        <section>
          <div className="eyebrow">SALES WORKSPACE</div>
          <h1>
            Know who to
            <br />
            follow up with.
          </h1>
          <p>
            Bring your leads, conversations and pipeline together with
            transparent lead scoring.
          </p>
          <div className="sample">
            <small>SCORING EXAMPLE</small>
            <div className="flex items-center gap-4">
              <div className="ring">90</div>
              <div>
                <strong>High-priority lead</strong>
                <p>HOT · Schedule a meeting</p>
              </div>
            </div>
            {[
              "Business email & company",
              "Decision maker & referral",
              "High engagement & recent activity",
            ].map((s, i) => (
              <div className="spread" key={s}>
                {s}
                <strong>+{25 + i * 5}</strong>
              </div>
            ))}
          </div>
        </section>
      </aside>
      <section>
        <Logo />
        <form
          onSubmit={handleSubmit(async (data) => {
            try {
              await api.post("auth/login", data);
              reload();
            } catch (e) {
              set(e.response?.data.message || "Unable to sign in");
            }
          })}
        >
          <h1>Welcome back</h1>
          <p>Sign in to your SmartCRM workspace.</p>
          <label>
            Email address
            <input type="email" required {...register("email")} />
          </label>
          <label>
            Password
            <input type="password" required {...register("password")} />
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={isSubmitting} className="primary">
            Sign in <I.ArrowRight />
          </button>
          {demo.data && (
            <button
              className="btn justify-center"
              type="button"
              onClick={async () => {
                try {
                  await api.post("auth/demo");
                  reload();
                } catch {
                  set("Demo unavailable");
                }
              }}
            >
              Explore demo workspace
            </button>
          )}
        </form>
      </section>
    </main>
  );
}
function App() {
  const go = useNavigate(),
    [, k = "dashboard", id, mode] = useLocation().pathname.split("/"),
    kind = k || "dashboard";
  const [menu, setMenu] = useState(false),
    [collapsed, collapse] = useState(false),
    [quick, setQuick] = useState(false),
    [dark, theme] = useState(localStorage.theme === "dark"),
    [q, search] = useState(""),
    [toast, say] = useState(""),
    [busy, lock] = useState(false);
  const auth = useQuery({
    queryKey: ["auth"],
    queryFn: () => api.get("auth").then((r) => r.data),
  });
  const user = auth.data;
  const data = useQuery({
    queryKey: ["data", user?.id],
    enabled: !!user,
    queryFn: async () => {
      let [a, b] = await Promise.all([api.get("dashboard"), api.get("users")]);
      return { ...a.data, users: b.data };
    },
    refetchInterval: 90000,
  });
  useEffect(() => {
    const reset = () => {
      client.clear();
      auth.refetch();
    };
    window.addEventListener("expired", reset);
    return () => window.removeEventListener("expired", reset);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    setMenu(false);
    setQuick(false);
    search("");
    window.scrollTo(0, 0);
  }, [kind, id, mode]);
  useEffect(() => {
    let t = setTimeout(() => say(""), 4200);
    return () => clearTimeout(t);
  }, [toast]);
  if (auth.isPending || (user && data.isLoading))
    return <div className="skeleton">Loading workspace…</div>;
  if (!user) return <Login reload={auth.refetch} />;
  if (!data.data)
    return (
      <button onClick={() => data.refetch()}>
        Unable to load records. Retry
      </button>
    );
  const db = data.data,
    all = Object.keys(db)
      .filter((s) => s !== "users")
      .flatMap((s) => db[s]),
    find = (n) => all.find((x) => x.id == n),
    owner = (n) => db.users.find((u) => u.id == n)?.name,
    company = (x) => find(x.company)?.name || x.data?.business;
  const money = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: db.settings[0].data.currency || "USD",
      maximumFractionDigits: 0,
    }).format(n);
  async function run(fn, msg = "Saved", dest?: string) {
    if (busy) return;
    lock(true);
    try {
      let result = await fn();
      await data.refetch();
      say(msg);
      if (dest) go(dest);
      return result ?? true;
    } catch (e) {
      say(e.response?.data?.message || e.message || "Please try again");
      return false;
    } finally {
      lock(false);
    }
  }
  const update = (x: Row, props: any) =>
    run(() => api.put(x.kind + "/" + x.id, { ...x, ...props }));
  const url = (x) => "/" + x.kind + "/" + x.id;
  const unread = db.notifications.filter((x) => x.status !== "Read");
  const result = all.filter(
    (x) =>
      [
        "leads",
        "contacts",
        "companies",
        "tasks",
        "deals",
        "campaigns",
      ].includes(x.kind) &&
      (x.name + " " + x.email + " " + company(x))
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const row = (Array.isArray(db[kind]) ? db[kind] : []).find((x) => x.id == id);
  const dashboards = ["dashboard", "analytics", "reports"].includes(kind);
  const restricted =
    ["settings", "automation-rules", "scoring-rules"].includes(kind) &&
    user.role !== "Admin";
  return (
    <C.Provider
      value={{
        db,
        user,
        all,
        go,
        find,
        url,
        owner,
        company,
        money,
        run,
        say,
        busy,
        update,
      }}
    >
      <div
        className={"shell " + (menu ? "open " : "") + (collapsed ? "mini" : "")}
      >
        {menu && <div className="shade" onClick={() => setMenu(false)} />}
        <aside className="side">
          <Logo />
          <nav>
            {Object.entries(icons).map(([s, Icon], i) => (
              <React.Fragment key={s}>
                {[0, 5, 10].includes(i) && (
                  <small>
                    {i === 0
                      ? "WORKSPACE"
                      : i === 5
                        ? "PRODUCTIVITY"
                        : "INSIGHTS"}
                  </small>
                )}
                <Link
                  title={title(s)}
                  className={kind === s ? "active" : ""}
                  to={"/" + s}
                >
                  <Icon />
                  <span>{title(s)}</span>
                </Link>
              </React.Fragment>
            ))}
          </nav>
          <Link to="/profile" className="person">
            <i className="avatar">{initials(user.name)}</i>
            <span>
              {user.name}
              <small>
                {user.role === "Admin" ? "Administrator" : user.role}
              </small>
            </span>
            <I.ChevronsUpDown />
          </Link>
        </aside>
        <div className="content">
          <header>
            <button
              aria-label="Toggle navigation"
              onClick={() =>
                innerWidth < 900 ? setMenu(!menu) : collapse(!collapsed)
              }
            >
              <I.PanelLeft />
            </button>
            <div className="search">
              <I.Search />
              <input
                type="search"
                aria-label="Global search"
                placeholder="Search SmartCRM…"
                value={q}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") search("");
                }}
              />
              {q && (
                <div className="popover">
                  {result.length
                    ? result.map((x) => (
                        <Link key={x.id} to={url(x)}>
                          {x.name}
                          <small>{singular(x.kind)}</small>
                        </Link>
                      ))
                    : "No matches"}
                </div>
              )}
            </div>
            <div className="relative">
              <button
                aria-label="Quick create"
                className="primary"
                onClick={() => setQuick(!quick)}
              >
                <I.Plus />
                <span>Create</span>
                <I.ChevronDown />
              </button>
              {quick && (
                <div className="popover right">
                  {"leads contacts companies deals tasks meetings campaigns"
                    .split(" ")
                    .map((k) => (
                      <Link key={k} to={"/" + k + "/new"}>
                        {singular(k)}
                      </Link>
                    ))}
                </div>
              )}
            </div>
            <button aria-label="Switch theme" onClick={() => theme(!dark)}>
              {dark ? <I.Sun /> : <I.Moon />}
            </button>
            <Link
              className="relative"
              aria-label="Notifications"
              to="/notifications"
            >
              <I.Bell />
              {!!unread.length && <b className="dot" />}
            </Link>
            <Link className="avatar" to="/profile">
              {initials(user.name)}
            </Link>
          </header>
          <main key={kind + id + mode}>
            {!dashboards && (
              <div className="crumb">
                <Link to="/">Workspace</Link> /{" "}
                <Link to={"/" + kind}>{title(kind)}</Link>
                {id && " / " + (row?.name || "New")}
              </div>
            )}
            {dashboards ? (
              <React.Suspense
                fallback={<div className="skeleton">Loading dashboard…</div>}
              >
                <Dashboard
                  overview={kind === "dashboard"}
                  reports={kind === "reports"}
                />
              </React.Suspense>
            ) : kind === "calendar" ? (
              <Calendar />
            ) : kind === "profile" ? (
              <>
                <Editor kind="users" x={user} />
                <button
                  onClick={async () => {
                    await api.post("auth/logout");
                    client.clear();
                    go("/");
                    location.reload();
                  }}
                >
                  Sign out
                </button>
              </>
            ) : !Array.isArray(db[kind]) ? (
              <h1>Page not found</h1>
            ) : id && restricted ? (
              <h1>Access denied</h1>
            ) : (id === "new" &&
                fields[kind] &&
                !restricted &&
                !["automation-rules", "settings"].includes(kind)) ||
              (row && (mode === "edit" || kind === "users")) ? (
              <Editor kind={kind} x={row} />
            ) : row ? (
              <Detail x={row} />
            ) : id ? (
              <h1>Record unavailable</h1>
            ) : (
              <Records kind={kind} />
            )}
          </main>
        </div>
        {toast && (
          <div role="status" className="toast">
            {toast}
          </div>
        )}
      </div>
    </C.Provider>
  );
}
createRoot(document.querySelector("#root")!).render(
  <QueryClientProvider client={client}>
    <HashRouter>
      <App />
    </HashRouter>
  </QueryClientProvider>,
);
