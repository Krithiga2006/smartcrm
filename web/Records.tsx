import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  DndContext,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
  KeyboardSensor,
} from "@dnd-kit/core";
import {
  Plus,
  Download,
  Upload,
  ChevronLeft,
  ChevronRight,
  Check,
  Pencil,
  Trash2,
  Mail,
  List,
  Columns3,
  CalendarDays,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  Tooltip,
  YAxis,
  XAxis,
} from "recharts";
import Papa from "papaparse";
import { useQuery } from "@tanstack/react-query";
import { api, useCRM, Select, Empty, badge, Person, exportCSV } from "./shared";
import {
  fields,
  states,
  options,
  day,
  stages,
  sum,
  title,
  singular,
  Row,
  sources,
  audience,
  rate,
} from "./model";
const labels = {
  label: "Custom action label",
  delay: "Task delay (days)",
  name: "Full name",
  business: "Company name",
  parent: "Related record",
  leadStatus: "Lead status",
  minimum: "Minimum score",
  activity: "Last meaningful activity",
  probability: "Probability (%)",
  current: "Current password",
  password: "New password",
  currency: "Currency (ISO code)",
  reason: "Loss reason",
  title: "Job title",
};
const base = "name email owner parent company campaign status due".split(" ");
const config = ["scoring-rules", "settings", "automation-rules"];
const fieldName = (f, k) =>
  f === "name"
    ? !["leads", "contacts", "users"].includes(k)
      ? ["emails", "email-templates"].includes(k)
        ? "Subject"
        : "Name"
      : "Full name"
    : f === "due"
      ? {
          deals: "Expected close",
          campaigns: "End date",
          leads: "Next follow-up",
        }[k] || "Date"
      : labels[f] || title(f);
function record(k, raw, x?, user?) {
  if (k === "users")
    return { ...raw, id: x?.id, active: raw.active === "true" };
  const row = { ...x, kind: k, data: { ...x?.data } };
  for (const [f, v] of Object.entries(raw)) {
    if (base.includes(f) && k !== "scoring-rules")
      row[f] = ["owner", "parent", "campaign", "company"].includes(f)
        ? Number(v) || null
        : v || null;
    else row.data[f] = v;
  }
  return row;
}
function renderTemplate(t, p, user, company, deal) {
  return t
    .replaceAll("{{first}}", p?.name.split(" ")[0] || "")
    .replaceAll("{{last}}", p?.name.split(" ").slice(1).join(" ") || "")
    .replaceAll("{{company}}", company(p || {}) || "")
    .replaceAll("{{rep}}", user.name)
    .replaceAll("{{deal}}", deal?.name || "");
}
export function Editor({ kind: k, x = null }: any) {
  const { db, user, company, find, all, run, busy, go, say } = useCRM(),
    [params] = useSearchParams();
  const list =
    k === "scoring-rules"
      ? Object.keys(x.data)
      : fields[k]
          .split(" ")
          .filter(
            (f) =>
              k !== "automation-rules" ||
              ["Hot lead", "Inactivity"].includes(x.name) ||
              !["delay", "priority"].includes(f),
          )
          .filter((f) => f !== "current" || x?.id === user.id);
  const [v, set] = useState<any>(() =>
    Object.fromEntries(
      list.map((f) => [
        f,
        String(
          x?.[f] ??
            x?.data?.[f] ??
            params.get(f) ??
            ({
              owner: user.id,
              priority: k === "automation-rules" ? "High" : "Medium",
              active: true,
              currency: "USD",
            }[f] ||
              (k === "campaigns" &&
              ["source", "engagement", "leadStatus"].includes(f)
                ? ""
                : (f === "status" ? states[k] : options[f])?.split("|")[0] ||
                  "")),
        ),
      ]),
    ),
  );
  const [preview, toggle] = useState(false),
    [lookup, filter] = useState<Record<string, string>>({});
  const related = all.filter(
    (p) =>
      (k === "emails"
        ? ["leads", "contacts"]
        : ["contacts", "leads", "companies", "deals", "campaigns"]
      ).includes(p.kind) && p.id !== x?.id,
  );
  function change(f, value) {
    const next = { ...v, [f]: value };
    if (k === "emails" && ["template", "parent"].includes(f) && next.template) {
      let t = find(next.template),
        p = find(next.parent);
      for (let key of ["name", "body"])
        next[key] = renderTemplate(
          key === "name" ? t.name : t.data.body,
          p,
          user,
          company,
          db.deals.find((d) => d.parent == next.parent),
        );
    }
    set(next);
  }
  const dest = k === "users" && x?.id === user.id ? "/profile" : "/" + k;
  return (
    <section className="panel editor">
      <h1>
        {k === "users" && x?.id === user.id
          ? "My profile"
          : (x ? "Edit " : "New ") +
            (config.includes(k) ? title(k) : singular(k))}
      </h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const body = record(k, v, x, user);
            const res =
              k === "users" || !x
                ? await api.post(k, body)
                : await api.put(k + "/" + x.id, body);
            if (k === "users" && x?.id === user.id) location.reload();
            else
              go(
                k === "users" || config.includes(k)
                  ? dest
                  : "/" + k + "/" + res.data.id,
              );
          }, "Saved successfully");
        }}
      >
        <div className="formgrid">
          {list.map((f) => {
            const opt = f === "status" ? states[k] : options[f];
            const links = {
              parent: related,
              owner: db.users.filter((u) => u.active),
              company: db.companies,
              campaign: db.campaigns,
              template: db["email-templates"],
            }[f];
            const wide = ["body", "description", "Personal domains"].includes(
              f,
            );
            const required =
              ["name", "body", "current"].includes(f) ||
              (f === "email" && ["users", "leads", "contacts"].includes(k)) ||
              (f === "due" && ["tasks", "meetings"].includes(k)) ||
              (f === "password" && !x) ||
              (f === "reason" && v.status === "Closed Lost") ||
              k === "scoring-rules" ||
              f === "currency" ||
              (f === "parent" && k === "emails");
            const props = {
              "aria-label": fieldName(f, k),
              value: v[f],
              required,
              onChange: (e) => change(f, e.target.value),
            };
            const numeric =
              (k === "scoring-rules" && !wide) ||
              ["budget", "value", "minimum", "probability", "delay"].includes(
                f,
              );
            return (
              <label key={f} className={wide ? "wide" : ""}>
                {fieldName(f, k)}
                {required ? " *" : ""}
                {links?.length > 8 && (
                  <input
                    aria-label={"Search " + fieldName(f, k)}
                    type="search"
                    placeholder="Type to narrow options…"
                    value={lookup[f] || ""}
                    onChange={(e) => filter({ ...lookup, [f]: e.target.value })}
                  />
                )}
                {links ? (
                  <select {...props}>
                    <option value="">Select…</option>
                    {links
                      .filter(
                        (p) =>
                          p.id == v[f] ||
                          !lookup[f] ||
                          p.name
                            .toLowerCase()
                            .includes(lookup[f].toLowerCase()),
                      )
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {f === "parent" ? " · " + singular(p.kind) : ""}
                        </option>
                      ))}
                  </select>
                ) : opt ? (
                  <select
                    {...props}
                    disabled={
                      k === "users" &&
                      x?.id === user.id &&
                      ["role", "active"].includes(f)
                    }
                  >
                    {k === "campaigns" &&
                      ["source", "engagement", "leadStatus"].includes(f) && (
                        <option value="">Any</option>
                      )}
                    {opt
                      .split("|")
                      .filter((o) => k !== "emails" || o === "Draft")
                      .map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                  </select>
                ) : wide ? (
                  <textarea {...props} rows={f === "body" ? 8 : 3} />
                ) : (
                  <input
                    {...props}
                    min={numeric && k !== "scoring-rules" ? 0 : undefined}
                    max={
                      ["minimum", "probability"].includes(f)
                        ? 100
                        : f === "activity"
                          ? day()
                          : undefined
                    }
                    step={numeric ? "any" : undefined}
                    type={
                      numeric
                        ? "number"
                        : ["start", "due", "activity"].includes(f)
                          ? "date"
                          : ["email", "time", "password"].includes(f)
                            ? f
                            : f === "current"
                              ? "password"
                              : "text"
                    }
                  />
                )}
              </label>
            );
          })}
        </div>
        {["emails", "email-templates"].includes(k) && (
          <>
            <p>
              Variables in templates ·{" "}
              {"{{first}} {{last}} {{company}} {{rep}} {{deal}}"}
            </p>
            <button type="button" onClick={() => toggle(!preview)}>
              Preview
            </button>
            {preview && (
              <article>
                {v.name}
                <p>{v.body}</p>
              </article>
            )}
          </>
        )}
        <div className="actions">
          <button className="primary" disabled={busy}>
            <Check />
            {k === "emails" ? "Save draft" : "Save"}
          </button>
          <button type="button" onClick={() => go(-1)}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
function Card({ x }) {
  const { money, url } = useCRM();
  const drag = useDraggable({ id: x.id });
  return (
    <div
      ref={drag.setNodeRef}
      className="panel"
      style={{
        transform: drag.transform
          ? "translate(" + drag.transform.x + "px," + drag.transform.y + "px)"
          : undefined,
        zIndex: drag.isDragging ? 5 : 0,
        position: "relative",
      }}
    >
      <button
        className="grip"
        aria-label="Move deal"
        {...drag.attributes}
        {...drag.listeners}
      >
        ⠿
      </button>
      <Link to={url(x)}>{x.name}</Link>
      <h2>{money(+x.data.value || 0)}</h2>
      <small>
        {x.data.probability || 0}% · {x.due || "No date"}
      </small>
    </div>
  );
}
function Column({ stage, rows }) {
  const { money } = useCRM(),
    drop = useDroppable({ id: stage });
  return (
    <div ref={drop.setNodeRef} className={drop.isOver ? "over" : ""}>
      <b>
        {stage} · {rows.length}
      </b>
      <p>{money(sum(rows))}</p>
      {rows.map((x) => (
        <Card key={x.id} x={x} />
      ))}
    </div>
  );
}
function Pipeline({ rows }) {
  const { find, update } = useCRM(),
    sensors = useSensors(
      useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
      useSensor(KeyboardSensor),
    );
  return (
    <DndContext
      sensors={sensors}
      onDragEnd={({ active, over }) => {
        if (!over) return;
        let x = find(active.id),
          reason =
            over.id === "Closed Lost"
              ? prompt("Reason for loss")
              : x.data.reason;
        if (over.id === "Closed Lost" && !reason) return;
        update(x, {
          status: over.id,
          data: { ...x.data, reason: reason || "" },
        });
      }}
    >
      <div className="pipeline">
        {stages.map((stage) => (
          <Column
            key={stage}
            stage={stage}
            rows={rows.filter((x) => x.status === stage)}
          />
        ))}
      </div>
    </DndContext>
  );
}
export function Records({ kind: k }) {
  const { db, user, owner, company, money, run, update, go, say } = useCRM(),
    [params] = useSearchParams();
  const lead = k === "leads",
    deal = k === "deals",
    people = lead || k === "contacts",
    isConfig = config.includes(k),
    notices = k === "notifications";
  const [q, Q] = useState(""),
    [status, S] = useState(""),
    [temp, T] = useState(params.get("temperature") || ""),
    [rep, R] = useState(""),
    [source, A] = useState(""),
    [page, P] = useState(0),
    [selected, select] = useState<number[]>([]),
    [kanban, K] = useState(deal),
    [sort, order] = useState(lead ? "Score" : "Newest"),
    [min, M] = useState(""),
    [until, U] = useState("");
  const rows = db[k]
    .filter(
      (x) =>
        (!q ||
          [
            x.name,
            x.email,
            x.data?.phone,
            x.data?.business,
            company(x),
            x.data?.body,
          ]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase())) &&
        (!status || x.status === status) &&
        (!temp ||
          x.temperature === temp ||
          (temp === "Inactive" && (x.data.activity || x.created) <= day(-7))) &&
        (!source || x.data.source === source) &&
        (!rep || x.owner == rep) &&
        (!min || Number(x.data.value) >= +min) &&
        (!until || (x.due && x.due <= until)),
    )
    .sort((a, b) =>
      sort === "Score"
        ? b.score - a.score
        : sort === "Name"
          ? a.name.localeCompare(b.name)
          : sort === "Date"
            ? (a.due || "z").localeCompare(b.due || "z")
            : b.id - a.id,
    );
  const filtered = (fn) => (v) => {
    P(0);
    fn(v);
  };
  function bulk(action) {
    if (action === "Delete" && !confirm("Delete selected leads?")) return;
    const group = db[k].filter((x) => selected.includes(x.id));
    run(async () => {
      for (let x of group)
        await (action === "Delete"
          ? api.delete(k + "/" + x.id)
          : api.put(k + "/" + x.id, {
              ...x,
              ...(Number(action)
                ? { owner: Number(action) }
                : { status: action }),
            }));
      select([]);
    }, "Selection updated");
  }
  function load(file) {
    if (!file) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: ({ data, errors }) => {
        if (errors.length || !data.length)
          return say("Check the CSV structure");
        run(
          () =>
            api.post(
              k + "/import",
              data.map((r) =>
                record(k, {
                  source: "Other",
                  engagement: "Low",
                  ...Object.fromEntries(
                    Object.entries(r).filter(
                      ([f, v]) => fields[k].split(" ").includes(f) && v,
                    ),
                  ),
                }),
              ),
            ),
          data.length + " imported",
        );
      },
    });
  }
  const canEdit =
    (!isConfig || user.role === "Admin") &&
    !notices &&
    !(user.role === "Sales" && ["users", "email-templates"].includes(k));
  return (
    <>
      <div className="spread page">
        <h1>{title(k)}</h1>
        <div className="actions">
          {people && (
            <label className="btn">
              <Upload />
              Import CSV
              <input
                type="file"
                accept=".csv"
                hidden
                onChange={(e) => load(e.target.files[0])}
              />
            </label>
          )}
          {!isConfig && (
            <button disabled={!rows.length} onClick={() => exportCSV(rows, k)}>
              <Download />
              Export
            </button>
          )}
          {deal && (
            <button onClick={() => K(!kanban)}>
              {kanban ? <List /> : <Columns3 />}
              {kanban ? "Table" : "Pipeline"}
            </button>
          )}
          {canEdit && !isConfig && (
            <Link className="primary" to={"/" + k + "/new"}>
              <Plus />
              {k === "emails" ? "Compose" : "New " + singular(k)}
            </Link>
          )}
          {notices && (
            <button
              onClick={() =>
                run(() =>
                  Promise.all(
                    rows
                      .filter((x) => x.status === "Unread")
                      .map((x) => api.put(k + "/" + x.id, x)),
                  ),
                )
              }
            >
              Mark all read
            </button>
          )}
        </div>
      </div>
      <div className="actions">
        {k === "settings" &&
          ["users", "scoring-rules", "profile"].map((s) => (
            <Link className="btn" key={s} to={"/" + s}>
              {title(s)}
            </Link>
          ))}
        {k === "emails" && (
          <Link className="btn" to="/email-templates">
            Templates
          </Link>
        )}
        {k === "tasks" && (
          <Link className="btn" to="/meetings">
            Meetings
          </Link>
        )}
      </div>
      <section className="panel">
        <div className="actions">
          <input
            type="search"
            placeholder={"Search " + title(k).toLowerCase()}
            value={q}
            onChange={(e) => filtered(Q)(e.target.value)}
          />
          {states[k] && (
            <Select
              label="All statuses"
              options={(states[k] + (lead ? "|Converted" : "")).split("|")}
              value={status}
              set={filtered(S)}
            />
          )}
          {lead && (
            <>
              <Select
                label="Temperature"
                options={["HOT", "WARM", "COLD", "Inactive"]}
                value={temp}
                set={filtered(T)}
              />
              <Select
                label="Source"
                options={sources.split("|")}
                value={source}
                set={filtered(A)}
              />
            </>
          )}
          {(people || deal || k === "tasks") && (
            <Select
              label="Owner"
              options={db.users}
              value={rep}
              set={filtered(R)}
            />
          )}
          {deal && (
            <>
              <input
                type="number"
                placeholder="Min. value"
                value={min}
                onChange={(e) => filtered(M)(e.target.value)}
              />
              <label>
                By
                <input
                  type="date"
                  value={until}
                  onChange={(e) => filtered(U)(e.target.value)}
                />
              </label>
            </>
          )}
          <select
            aria-label="Sort"
            value={sort}
            onChange={(e) => filtered(order)(e.target.value)}
          >
            <option>Newest</option>
            <option>Name</option>
            {lead && <option>Score</option>}
            <option>Date</option>
          </select>
        </div>
        {lead && !!selected.length && (
          <div className="actions">
            {selected.length} selected
            <Select
              label="Change status"
              value=""
              options={states.leads.split("|")}
              set={bulk}
            />
            <Select label="Assign to" value="" options={db.users} set={bulk} />
            <button onClick={() => bulk("Delete")}>Delete</button>
          </div>
        )}
        {kanban ? (
          <Pipeline rows={rows} />
        ) : (
          <>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {lead && <th />}
                    <th>{singular(k)}</th>
                    {lead && (
                      <>
                        <th>Score</th>
                        <th>Temperature</th>
                        <th>Source</th>
                      </>
                    )}
                    {people && <th>Email</th>}
                    {deal && <th>Value</th>}
                    <th>Status</th>
                    <th>{k === "users" ? "Role" : "Owner"}</th>
                    <th>Date</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(page * 10, page * 10 + 10).map((x) => (
                    <tr key={x.id}>
                      {lead && (
                        <td>
                          <input
                            type="checkbox"
                            aria-label={"Select " + x.name}
                            checked={selected.includes(x.id)}
                            onChange={(e) =>
                              select(
                                e.target.checked
                                  ? [...selected, x.id]
                                  : selected.filter((i) => i !== x.id),
                              )
                            }
                          />
                        </td>
                      )}
                      <td>
                        {people ? (
                          <Person x={x} />
                        ) : (
                          <Link to={"/" + k + "/" + x.id}>{x.name}</Link>
                        )}
                      </td>
                      {lead && (
                        <>
                          <td className="score">{x.score}</td>
                          <td>{badge(x.temperature)}</td>
                          <td>{x.data.source}</td>
                        </>
                      )}
                      {people && <td>{x.email}</td>}
                      {deal && <td>{money(+x.data.value || 0)}</td>}
                      <td>
                        {badge(
                          x.status ||
                            (k === "users"
                              ? x.active
                                ? "Active"
                                : "Disabled"
                              : "—"),
                        )}
                      </td>
                      <td>{x.role || owner(x.owner)}</td>
                      <td
                        className={
                          x.due < day() &&
                          ![
                            "Completed",
                            "Closed Won",
                            "Closed Lost",
                            "Cancelled",
                          ].includes(x.status)
                            ? "late"
                            : ""
                        }
                      >
                        {x.due || x.created}
                      </td>
                      <td>
                        {notices
                          ? x.status === "Unread" && (
                              <button
                                onClick={() => update(x, { status: "Read" })}
                              >
                                Mark read
                              </button>
                            )
                          : canEdit &&
                            x.status !== "Converted" &&
                            (k !== "emails" || x.status === "Draft") && (
                              <Link
                                aria-label={"Edit " + x.name}
                                to={"/" + k + "/" + x.id + "/edit"}
                              >
                                <Pencil />
                              </Link>
                            )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length && <Empty />}
            </div>
            <div className="spread pager">
              <small>{rows.length} records</small>
              <div className="actions">
                <button
                  aria-label="Previous page"
                  disabled={!page}
                  onClick={() => P(page - 1)}
                >
                  <ChevronLeft />
                </button>
                {page + 1}
                <button
                  aria-label="Next page"
                  disabled={(page + 1) * 10 >= rows.length}
                  onClick={() => P(page + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </>
  );
}
function Campaign({ x }) {
  const { db, money, run, user, company } = useCRM();
  const people = audience(x, db.leads),
    leads = db.leads.filter((l) => l.campaign === x.id),
    converted = leads.filter((l) => l.status === "Converted").length,
    budget = Number(x.data.budget || 0),
    revenue = sum(
      db.deals.filter((d) => d.campaign === x.id && d.status === "Closed Won"),
    ),
    template = db["email-templates"].find((t) => t.id == x.data.template);
  const stats = {
    "Targeted leads": new Set(
      db.emails
        .filter((e) => e.campaign === x.id && e.status !== "Draft")
        .map((e) => e.parent),
    ).size,
    "Eligible audience": people.length,
    "Generated leads": leads.length,
    Qualified: leads.filter((l) => l.status === "Qualified").length,
    Converted: converted,
    "Cost per lead": leads.length ? money(budget / leads.length) : "—",
    Conversion: rate(converted, leads.length),
    Revenue: money(revenue),
    ROI: budget ? rate(revenue - budget, budget) : "—",
  };
  function send() {
    if (
      confirm(
        "Send to " +
          people.length +
          " subscribed recipients using the configured email mode?",
      )
    )
      run(async () => {
        for (let p of people) {
          const fill = (t) =>
            renderTemplate(
              t,
              p,
              user,
              company,
              db.deals.find((d) => d.parent === p.id),
            );
          let draft = await api.post("emails", {
            parent: p.id,
            name: fill(template.name),
            campaign: x.id,
            data: { body: fill(template.data.body) },
          });
          await api.post("emails/" + draft.data.id + "/send");
        }
      }, "Review email history for individual outcomes");
  }
  return (
    <section className="panel">
      <h2>Campaign performance</h2>
      <div className="metrics">
        {Object.entries(stats).map(([name, val]) => (
          <div key={name}>
            <small>{name}</small>
            {val}
          </div>
        ))}
      </div>
      <h2>Audience preview</h2>
      <p>{people.map((l) => l.name).join(", ") || "No subscribed matches"}</p>
      {template && x.status === "Active" && !!people.length && (
        <button onClick={send}>Send {template.name}</button>
      )}
    </section>
  );
}
export function Detail({ x }) {
  const { user, go, url, update, all, find, owner, company, run } = useCRM(),
    k = x.kind,
    lead = k === "leads",
    path = k + "/" + x.id;
  const history = useQuery({
    queryKey: [path, x.version, "history", all.length],
    queryFn: () => api.get(path + "/history").then((r) => r.data),
  });
  const breakdown = useQuery({
    queryKey: [path, x.version, "score"],
    enabled: lead,
    queryFn: () => api.get(path + "/breakdown").then((r) => r.data),
  });
  const b = breakdown.data,
    h = history.data || [],
    scores = h
      .filter((t) => t.action === "Score")
      .map((t) => ({ ...JSON.parse(t.details), date: t.created.slice(0, 10) }))
      .reverse();
  const related = all.filter((y) =>
    [y.parent, y.company, y.campaign].includes(x.id),
  );
  const customer = [
    "leads",
    "contacts",
    "companies",
    "deals",
    "campaigns",
  ].includes(k);
  const locked =
    x.status === "Converted" ||
    (k === "emails" && x.status !== "Draft") ||
    k === "notifications" ||
    (config.includes(k) && user.role !== "Admin") ||
    (k === "email-templates" && user.role === "Sales");
  return (
    <>
      <div className="spread page">
        <div>
          <h1>{x.name}</h1>
          <p>
            {company(x)} {x.email} {badge(x.status)}
          </p>
        </div>
        <div className="actions">
          {!locked && (
            <Link className="btn" to={url(x) + "/edit"}>
              <Pencil />
              Edit
            </Link>
          )}
          {!config.includes(k) && !locked && (
            <button
              onClick={() =>
                confirm("Delete this record?") &&
                run(() => api.delete(path), "Deleted", "/" + k)
              }
            >
              <Trash2 />
              Delete
            </button>
          )}
          {lead && x.status === "Qualified" && (
            <button
              className="primary"
              onClick={() =>
                run(async () => {
                  let r = await api.post(path + "/convert");
                  go(url(r.data));
                }, "Converted to contact and deal")
              }
            >
              Convert lead
            </button>
          )}
          {k === "tasks" && x.status !== "Completed" && (
            <button onClick={() => update(x, { status: "Completed" })}>
              Complete
            </button>
          )}
          {k === "emails" && !locked && (
            <button
              onClick={() =>
                confirm("Send using the configured mail mode?") &&
                run(() => api.post(path + "/send"), "Check the sending status")
              }
            >
              Send email
            </button>
          )}
        </div>
      </div>
      {customer && (
        <div className="actions">
          {[
            "notes",
            "activities",
            "tasks",
            "meetings",
            ...(["leads", "contacts"].includes(k) ? ["emails"] : []),
            ...(k === "contacts" ? ["deals"] : []),
          ].map((s) => (
            <Link key={s} className="btn" to={"/" + s + "/new?parent=" + x.id}>
              <Plus />
              {singular(s)}
            </Link>
          ))}
        </div>
      )}
      <div className="pairs">
        <section className="panel">
          <h2>Record details</h2>
          {Object.entries({
            Owner: owner(x.owner),
            Company: company(x),
            Related: find(x.parent)?.name,
            Campaign: find(x.campaign)?.name,
            Date: x.due,
            Created: x.created,
            Updated: x.updated?.slice(0, 10),
            ...x.data,
          }).map(([key, v]) =>
            v ? (
              <div className="entry" key={key}>
                <small>{fieldName(key, k)}</small>
                <article>{String(v)}</article>
              </div>
            ) : null,
          )}
          {x.parent && find(x.parent) && (
            <Link className="btn" to={url(find(x.parent))}>
              Open related record
            </Link>
          )}
        </section>
        {lead && b && (
          <section className="panel">
            <div className="spread">
              <div
                className="ring"
                style={{
                  background:
                    "conic-gradient(#5754e8 " + b.score + "%,var(--line) 0)",
                }}
              >
                <strong>{b.score}</strong>
              </div>
              <div>
                <h2>Lead score {badge(b.temperature)}</h2>
                <small>Rule version {b.version} · Not a probability</small>
              </div>
            </div>
            {Object.entries(b.contributions).map(([s, n]: any) => (
              <div key={s} className="entry">
                {s}
                <b>
                  {n > 0 ? "+" : ""}
                  {n}
                </b>
              </div>
            ))}
            <p>{b.advice.join(" ")}</p>
            <button
              onClick={() =>
                run(async () => {
                  await api.post(path + "/recalculate");
                  history.refetch();
                  breakdown.refetch();
                })
              }
            >
              Recalculate
            </button>
            <h2>Score history</h2>
            {scores.length > 1 &&
              (() => {
                const prev = scores.at(-2).contributions,
                  current = scores.at(-1).contributions;
                return (
                  <small>
                    {[
                      ...new Set([
                        ...Object.keys(prev),
                        ...Object.keys(current),
                      ]),
                    ]
                      .map((k) => {
                        let diff = (current[k] || 0) - (prev[k] || 0);
                        return diff
                          ? k + " " + (diff > 0 ? "+" : "") + diff
                          : "";
                      })
                      .filter(Boolean)
                      .join(" · ") || "No contribution changes"}
                  </small>
                );
              })()}
            <ResponsiveContainer width="100%" height={120}>
              <LineChart data={scores}>
                <XAxis dataKey="date" fontSize={10} />
                <YAxis domain={[0, 100]} width={32} />
                <Tooltip />
                <Line dataKey="score" stroke="#4f46e5" />
              </LineChart>
            </ResponsiveContainer>
          </section>
        )}
        {k === "campaigns" && <Campaign x={x} />}
        <section className="panel">
          <h2>Related records</h2>
          {related.map((y) => (
            <Link key={y.id} className="task" to={url(y)}>
              {y.name}
              <small>
                {singular(y.kind)} · {y.status}
              </small>
            </Link>
          ))}
          {!related.length && <Empty />}
        </section>
        <section className="panel">
          <h2>Activity timeline</h2>
          {h.map((t, i) => (
            <div key={i} className="entry">
              <div>
                <b>{t.action}</b>
                <small>
                  {t.name || "Automation"} ·{" "}
                  {new Date(t.created).toLocaleString()}
                </small>
              </div>
              <article>
                {t.action === "Score"
                  ? JSON.parse(t.details).score +
                    " · " +
                    Object.entries(JSON.parse(t.details).contributions)
                      .map(([s, v]) => s + " " + v)
                      .join(", ")
                  : t.details}
              </article>
            </div>
          ))}
          {!h.length && <Empty />}
        </section>
      </div>
    </>
  );
}
export function Calendar() {
  const { db, url } = useCRM(),
    [date, D] = useState(day()),
    [view, V] = useState("Month");
  const month = date.slice(0, 7) + "-01",
    first =
      view === "Month"
        ? day(-new Date(month).getUTCDay(), month)
        : view === "Week"
          ? day(-new Date(date).getUTCDay(), date)
          : date;
  const n = view === "Month" ? 42 : view === "Week" ? 7 : 1;
  const move = (dir) =>
    D(
      n === 42
        ? day(0, day(dir > 0 ? 32 : -1, month).slice(0, 7) + "-01")
        : day(n * dir, date),
    );
  const events = [...db.meetings, ...db.tasks, ...db.leads, ...db.deals]
    .filter((x) => x.due)
    .sort((a, b) => a.due.localeCompare(b.due));
  return (
    <>
      <div className="spread page">
        <h1>Calendar</h1>
        <div className="actions">
          <button aria-label="Previous" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <input
            aria-label="Calendar date"
            type="date"
            value={date}
            onChange={(e) => e.target.value && D(e.target.value)}
          />
          <button aria-label="Next" onClick={() => move(1)}>
            <ChevronRight />
          </button>
          <select
            aria-label="View"
            value={view}
            onChange={(e) => V(e.target.value)}
          >
            <option>Month</option>
            <option>Week</option>
            <option>Day</option>
          </select>
          <Link className="primary" to={"/meetings/new?due=" + date}>
            New meeting
          </Link>
        </div>
      </div>
      <div className="scroll">
        <div
          className="calendar"
          style={{ gridTemplateColumns: "repeat(" + Math.min(n, 7) + ",1fr)" }}
        >
          {Array.from({ length: n }, (_, i) => day(i, first)).map((d) => (
            <div key={d} className={d === day() ? "today" : ""}>
              <Link to={"/meetings/new?due=" + d}>
                {new Date(d).toUTCString().slice(0, 11)}
              </Link>
              {events
                .filter((x) => x.due === d)
                .map((x) => (
                  <Link key={x.id} to={url(x)}>
                    {x.data.time} {x.name}
                  </Link>
                ))}
            </div>
          ))}
        </div>
      </div>
      <section className="panel">
        <h2>Upcoming</h2>
        {events
          .filter((x) => x.due >= day())
          .map((x) => (
            <Link className="task" key={x.id} to={url(x)}>
              {x.due} · {x.name}
            </Link>
          ))}
      </section>
    </>
  );
}
