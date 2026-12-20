import React, { createContext, useContext } from "react";
import axios from "axios";
import Papa from "papaparse";
import { Row, title } from "./model";
export const api = axios.create({ baseURL: "/api", headers: { "X-CRM": "1" } });
let refreshing;
api.interceptors.response.use(
  (r) => r,
  async (e) => {
    if (e.response?.status === 401 && !e.config.retry) {
      e.config.retry = true;
      try {
        await (refreshing ??= api
          .post("auth/refresh")
          .finally(() => (refreshing = null)));
        return api(e.config);
      } catch {
        if (e.config.url !== "auth") window.dispatchEvent(new Event("expired"));
      }
    }
    throw e;
  },
);
export const C = createContext<any>(null);
export const useCRM = () => useContext(C);
export function badge(s: string) {
  return <span className={"badge " + s?.split(" ").join("")}>{s}</span>;
}
export const initials = (s: string) =>
  s
    ?.split(" ")
    .slice(0, 2)
    .map((x) => x.charAt(0))
    .join("");
export function Person({ x }: { x: Row }) {
  const { go, company } = useCRM();
  return (
    <button className="person" onClick={() => go("/" + x.kind + "/" + x.id)}>
      <i className={"avatar a" + (x.id % 5)}>{initials(x.name)}</i>
      <span>
        {x.name}
        <small>{company(x) || x.email}</small>
      </span>
    </button>
  );
}
export function exportCSV(rows, name = "SmartCRM") {
  if (!rows.length) return;
  const flat = rows.map(({ data, ...r }) => ({ ...r, ...data }));
  const blob = new Blob(
    [
      Papa.unparse(flat, {
        columns: Array.from(new Set(flat.flatMap(Object.keys))) as string[],
        escapeFormulae: true,
      }),
    ],
    { type: "text/csv;charset=utf-8" },
  );
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Select({ label, options, value, set }: any) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      <option value="">{label}</option>
      {options.map((o) => (
        <option key={o.id ?? o} value={o.id ?? o}>
          {o.name ?? o}
        </option>
      ))}
    </select>
  );
}
export function Empty() {
  return <p className="empty">No records to show</p>;
}
