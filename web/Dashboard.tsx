import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from "recharts";
import {
  Users,
  Flame,
  BriefcaseBusiness,
  Target,
  ArrowUpRight,
  CalendarDays,
  Download,
  Printer,
  Clock3,
  Sparkles,
} from "lucide-react";
import { useCRM, badge, Person, Empty, Select, exportCSV } from "./shared";
import { day, sum, rate, sources, stages, Row } from "./model";
const colors = ["#f15b61", "#f7aa32", "#5288f6"];
const date = (s) =>
  new Date(s + "T12:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
function Bars({ name, data }) {
  return (
    <section className="panel">
      <h2>{name}</h2>
      {!data.length ? (
        <Empty />
      ) : (
        <ResponsiveContainer width="100%" height={210}>
          <BarChart data={data} layout="vertical">
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="name"
              width={108}
              tickLine={false}
              axisLine={false}
              fontSize={11}
            />
            <Tooltip />
            <Bar dataKey="value" fill="#6762ee" radius={4} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}
export default function Dashboard({ overview, reports }) {
  const { db, user, owner, money, go, update, url } = useCRM();
  const [range, set] = useState("30"),
    [from, start] = useState(day(-29)),
    [to, end] = useState(day()),
    [source, S] = useState(""),
    [rep, R] = useState(""),
    [campaign, C] = useState(""),
    [bucket, B] = useState("Daily");
  const first = range === "custom" ? from : day(1 - Number(range)),
    last = range === "custom" ? to : day();
  const leads: Row[] = db.leads.filter(
    (x) =>
      x.created >= first &&
      x.created <= last &&
      (!source || x.data.source === source) &&
      (!rep || x.owner == rep) &&
      (!campaign || x.campaign == campaign),
  );
  const filtered = (xs) =>
    xs.filter(
      (x) =>
        x.created >= first &&
        x.created <= last &&
        (!rep || x.owner == rep) &&
        (!campaign || x.campaign == campaign) &&
        (!source || leads.some((l) => x.parent === l.id)),
    );
  const deals = filtered(db.deals),
    won = deals.filter((x) => x.status === "Closed Won"),
    active = deals.filter((x) => !x.status.startsWith("Closed")),
    tasks = filtered(db.tasks),
    pending = tasks
      .filter((x) => !["Completed", "Cancelled"].includes(x.status))
      .sort((a, b) => a.due.localeCompare(b.due));
  const converted = leads.filter((x) => x.status === "Converted"),
    top = leads
      .filter((x) => !["Converted", "Lost", "Unqualified"].includes(x.status))
      .sort((a, b) => b.score - a.score);
  let trend = [],
    step = bucket === "Daily" ? 1 : 7;
  if (first && last)
    for (let d = first; d <= last && trend.length < 3660; d = day(step, d)) {
      const count = (xs) =>
        xs.filter((x) => x.created >= d && x.created < day(step, d)).length;
      trend.push({
        date: date(d),
        Leads: count(leads),
        Converted: count(converted),
        Deals: count(active),
        Hot: count(leads.filter((x) => x.temperature === "HOT")),
      });
    }
  const temps = ["HOT", "WARM", "COLD"].map((name) => ({
    name,
    value: leads.filter((x) => x.temperature === name).length,
  }));
  const cards = [
    ["Total leads", leads.length, Users, "Leads", "#5754e8", "leads"],
    [
      "Hot leads",
      temps[0].value,
      Flame,
      "Hot",
      "#ee575b",
      "leads?temperature=HOT",
    ],
    [
      "Pipeline value",
      money(sum(active)),
      BriefcaseBusiness,
      "Deals",
      "#0ca67b",
      "deals",
    ],
    [
      "Conversion rate",
      rate(converted.length, leads.length),
      Target,
      "Converted",
      "#9653e9",
      "analytics",
    ],
  ];
  const group = (xs, fn, value = (rows) => rows.length) =>
    Object.entries(Object.groupBy(xs, fn))
      .map(([name, list]) => ({ name, value: value(list) }))
      .sort((a, b) => b.value - a.value);
  const bySource = group(leads, (x) => x.data.source),
    byRep = group(
      leads,
      (x) => owner(x.owner),
      (xs) =>
        Number.parseFloat(
          rate(xs.filter((x) => x.status === "Converted").length, xs.length),
        ),
    );
  const stats = {
    "New leads": leads.filter((x) => x.status === "New").length,
    "Warm leads": temps[1].value,
    "Cold leads": temps[2].value,
    Qualified: leads.filter((x) => x.status === "Qualified").length,
    Converted: converted.length,
    Contacts: filtered(db.contacts).length,
    Companies: filtered(db.companies).length,
    "Active deals": active.length,
    Won: won.length,
    Lost: deals.length - active.length - won.length,
    "Expected revenue": money(sum(active, true)),
    "Won revenue": money(sum(won)),
    Pending: pending.length,
    Overdue: pending.filter((x) => x.due < day()).length,
  };
  const reportsData = [
    ...bySource.map((x) => ({ metric: "Source · " + x.name, value: x.value })),
    ...byRep.map((x) => ({
      metric: "Rep conversion % · " + x.name,
      value: x.value,
    })),
    ...db.campaigns.map((c) => ({
      metric: "Campaign leads · " + c.name,
      value: leads.filter((l) => l.campaign === c.id).length,
    })),
    ...cards.map((c) => ({ metric: c[0], value: c[1] })),
    ...Object.entries(stats).map(([metric, value]) => ({ metric, value })),
  ];
  return (
    <>
      <div className="spread page">
        <div>
          <h1>{overview ? "Dashboard" : reports ? "Reports" : "Analytics"}</h1>
          <p>
            {overview
              ? "Welcome back, " +
                user.name.split(" ")[0] +
                ". Here’s your sales overview."
              : "Performance by record creation date"}
          </p>
        </div>
        <div className="actions">
          <div className="dater">
            <CalendarDays />
            <select
              aria-label="Date range"
              value={range}
              onChange={(e) => set(e.target.value)}
            >
              {[7, 30, 90, 365].map((n) => (
                <option key={n} value={n}>
                  Last {n} days
                </option>
              ))}
              <option value="custom">Custom range</option>
            </select>
          </div>
          {!overview && (
            <>
              <button onClick={() => exportCSV(reportsData)}>
                <Download />
                Export
              </button>
              <button onClick={() => print()}>
                <Printer />
                Print
              </button>
            </>
          )}
        </div>
      </div>
      <div className="actions">
        {range === "custom" && (
          <>
            <input
              aria-label="From"
              type="date"
              value={from}
              onChange={(e) => start(e.target.value)}
            />
            <input
              aria-label="Until"
              type="date"
              value={to}
              onChange={(e) => end(e.target.value)}
            />
          </>
        )}
        {!overview && (
          <>
            <Select
              label="All sources"
              options={sources.split("|")}
              value={source}
              set={S}
            />
            <Select label="All owners" options={db.users} value={rep} set={R} />
            <Select
              label="All campaigns"
              options={db.campaigns}
              value={campaign}
              set={C}
            />
          </>
        )}
      </div>
      <div className="cards">
        {cards.map(([label, val, Icon, key, color, path]: any) => (
          <Link key={key} className="panel stat" to={"/" + path}>
            <div>
              <i style={{ background: color + "18", color }}>
                <Icon />
              </i>
              {label}
            </div>
            <div>
              <strong>{val}</strong>
              <div className="spark">
                <ResponsiveContainer>
                  <AreaChart data={trend}>
                    <defs>
                      <linearGradient id={key} x1="0" x2="0" y1="0" y2="1">
                        <stop stopColor={color} stopOpacity=".3" />
                        <stop offset="1" stopColor={color} stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <Area
                      type="monotone"
                      dataKey={key}
                      stroke={color}
                      strokeWidth={2}
                      fill={"url(#" + key + ")"}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </Link>
        ))}
      </div>
      {!overview && (
        <div className="panel metrics">
          {Object.entries(stats).map(([s, v]) => (
            <div key={s}>
              <small>{s}</small>
              <h2>{v}</h2>
            </div>
          ))}
        </div>
      )}
      <div className="split">
        <section className="panel">
          <div className="spread">
            <h2>Lead generation</h2>
            <select
              aria-label="Interval"
              value={bucket}
              onChange={(e) => B(e.target.value)}
            >
              <option>Daily</option>
              <option>Weekly</option>
            </select>
          </div>
          <div className="legend">
            <i />
            Total leads
            <i />
            Converted
          </div>
          <ResponsiveContainer width="100%" height={215}>
            <AreaChart
              data={trend}
              margin={{ top: 12, right: 14, left: -24, bottom: 0 }}
            >
              <defs>
                <linearGradient id="blue" x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor="#6366f1" stopOpacity=".23" />
                  <stop offset="1" stopColor="#6366f1" stopOpacity=".01" />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                strokeDasharray="4 4"
                stroke="var(--line)"
              />
              <XAxis
                dataKey="date"
                minTickGap={28}
                fontSize={11}
                axisLine={false}
                tickLine={false}
                dy={8}
              />
              <YAxis
                allowDecimals={false}
                fontSize={11}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip />
              <Area
                dataKey="Leads"
                stroke="#5853ea"
                strokeWidth={2.6}
                type="monotone"
                fill="url(#blue)"
              />
              <Area
                dataKey="Converted"
                stroke="#12b994"
                strokeWidth={2.2}
                type="monotone"
                fill="transparent"
              />
            </AreaChart>
          </ResponsiveContainer>
        </section>
        <section className="panel">
          <h2>Lead temperature</h2>
          <div className="donut">
            <ResponsiveContainer width="100%" height={173}>
              <PieChart>
                <Pie
                  data={temps}
                  dataKey="value"
                  innerRadius={60}
                  outerRadius={78}
                  stroke="none"
                  paddingAngle={3}
                  startAngle={90}
                  endAngle={-270}
                >
                  {temps.map((x, i) => (
                    <Cell key={i} fill={colors[i]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div>
              <strong>{leads.length}</strong>
              <small>Total leads</small>
            </div>
          </div>
          {temps.map((x, i) => (
            <div className="temp" key={i}>
              <i style={{ background: colors[i] }} />
              {["Hot", "Warm", "Cold"][i]}
              <b>{x.value}</b>
              <small>{rate(x.value, leads.length)}</small>
            </div>
          ))}
        </section>
        <section className="panel">
          <div className="spread">
            <h2>High-priority leads</h2>
            <Link to="/leads">
              View all <ArrowUpRight />
            </Link>
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Lead</th>
                  <th>Score</th>
                  <th>Temperature</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {top.slice(0, 5).map((x) => (
                  <tr key={x.id}>
                    <td>
                      <Person x={x} />
                    </td>
                    <td>
                      <b className="score">{x.score}</b>
                    </td>
                    <td>{badge(x.temperature)}</td>
                    <td>{badge(x.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!top.length && <Empty />}
          </div>
        </section>
        <section className="panel">
          <div className="spread">
            <h2>Upcoming tasks</h2>
            <Link to="/tasks">
              View all <ArrowUpRight />
            </Link>
          </div>
          {pending.slice(0, 5).map((x) => (
            <div className="task" key={x.id}>
              <input
                type="checkbox"
                aria-label={"Complete " + x.name}
                checked={false}
                onChange={() => update(x, { status: "Completed" })}
              />
              <Link to={url(x)}>
                {x.name}
                <small className={x.due < day() ? "late" : ""}>
                  <Clock3 />
                  {x.due === day() ? "Today" : date(x.due)}
                </small>
              </Link>
              {badge(x.data.priority)}
            </div>
          ))}
          {!pending.length && <Empty />}
        </section>
      </div>
      <section className="panel">
        <h2>
          <Sparkles /> Sales insights
        </h2>
        <p>
          Most leads from {bySource[0]?.name || "—"} · Top conversion rate by
          owner {byRep[0]?.name || "—"} ({byRep[0]?.value || 0}%) ·{" "}
          {active.filter((x) => x.due >= day() && x.due <= day(7)).length} deals
          closing in the next week
        </p>
      </section>
      <div className="pairs">
        <Bars
          name="Sales pipeline · value"
          data={stages.map((name) => ({
            name,
            value: sum(deals.filter((x) => x.status === name)),
          }))}
        />
        <Bars
          name="Monthly won revenue"
          data={group(
            won,
            (x) => (x.data.wonDate || x.updated).slice(0, 7),
            (xs) => sum(xs),
          )}
        />
        {!overview && (
          <>
            <Bars name="Lead sources" data={bySource} />
            <Bars name="Lead status" data={group(leads, (x) => x.status)} />
            <Bars
              name="Score distribution"
              data={group(
                leads,
                (x) =>
                  Math.floor(x.score / 10) * 10 +
                  "–" +
                  Math.min(100, Math.floor(x.score / 10) * 10 + 9),
              )}
            />
            <Bars
              name="Conversion funnel"
              data={[
                { name: "Total", value: leads.length },
                {
                  name: "Qualified+",
                  value: stats.Qualified + converted.length,
                },
                { name: "Converted", value: converted.length },
              ]}
            />
            <Bars
              name="Won vs lost"
              data={group(
                deals.filter((x) => x.status.startsWith("Closed")),
                (x) => x.status,
              )}
            />
            <Bars name="Rep conversion %" data={byRep} />
            <Bars
              name="Qualified by campaign"
              data={group(
                leads.filter((x) => x.status === "Qualified" && x.campaign),
                (x) => db.campaigns.find((y) => y.id === x.campaign)?.name,
              )}
            />
            <Bars
              name={
                "Task completion · " +
                rate(
                  tasks.filter((x) => x.status === "Completed").length,
                  tasks.length,
                )
              }
              data={group(tasks, (x) => x.status)}
            />
          </>
        )}
      </div>
      <section className="panel">
        <h2>Recent activity</h2>
        {[...leads, ...deals, ...tasks, ...db.activities]
          .sort((a, b) => b.updated.localeCompare(a.updated))
          .slice(0, 6)
          .map((x) => (
            <Link className="task" key={x.id} to={url(x)}>
              {x.name}
              <small>
                {x.status} · {x.updated.slice(0, 10)}
              </small>
            </Link>
          ))}
      </section>
    </>
  );
}
