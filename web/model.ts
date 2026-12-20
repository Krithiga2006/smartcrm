export type Row = {
  id?: number;
  version?: number;
  kind: string;
  name: string;
  email?: string;
  owner?: number;
  parent?: number;
  company?: number;
  campaign?: number;
  status?: string;
  score?: number;
  temperature?: string;
  due?: string;
  created?: string;
  updated?: string;
  data: Record<string, string>;
};
export const stages =
  "Prospecting|Qualification|Proposal|Negotiation|Closed Won|Closed Lost".split(
    "|",
  );
export const sources =
  "Website|Referral|Social Media|Email Campaign|Direct Inquiry|Event|Advertisement|Other";
export const states = {
  leads: "New|Contacted|Qualified|Unqualified|Lost",
  deals: stages.join("|"),
  campaigns: "Draft|Active|Completed|Cancelled",
  tasks: "Pending|In Progress|Completed|Cancelled",
  meetings: "Scheduled|Completed|Cancelled",
  emails: "Draft|Sent|Local preview|Failed",
  "automation-rules": "Enabled|Disabled",
};
export const options = {
  source: sources,
  engagement: "Low|Medium|High",
  priority: "Medium|High|Urgent|Low",
  consent: "Unknown|Subscribed|Unsubscribed",
  type: "Email Marketing|Social Media|Event|Referral|Advertisement|Other",
  role: "Sales|Manager|Admin",
  active: "true|false",
  category: "Follow-up call|Meeting|Demonstration|Sales appointment",
  leadStatus: states.leads + "|Converted",
};
export const fields = {
  leads:
    "name email phone company business title industry source status engagement activity due campaign consent owner description",
  contacts:
    "name email phone company business title industry address city country consent owner description",
  companies:
    "name industry website phone address city country owner description",
  deals:
    "name parent company value probability due status campaign owner reason description",
  tasks: "name parent priority status due time owner description",
  meetings: "name parent category status due time owner description",
  activities: "name parent description",
  notes: "name parent description",
  emails: "parent campaign template name body",
  "email-templates": "name body",
  campaigns:
    "name type status budget start due source engagement minimum leadStatus template owner description",
  users: "name email role active password current",
  "automation-rules": "status label delay priority",
  settings: "currency organization",
};
export const title = (s: string) =>
  ({
    "email-templates": "Email templates",
    "scoring-rules": "Lead scoring",
    "automation-rules": "Automation",
  })[s] || s?.charAt(0).toUpperCase() + s?.slice(1);
export const singular = (s: string) =>
  ({
    companies: "Company",
    emails: "Email",
    "email-templates": "Template",
    meetings: "Meeting",
  })[s] || title(s).replace(/s$/, "");
export function day(n = 0, base = new Date().toISOString().slice(0, 10)) {
  let d = new Date(base);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const sum = (rows: Row[], expected = false) =>
  rows.reduce(
    (s, x) =>
      s +
      (Number(x.data.value) || 0) *
        (expected ? Number(x.data.probability || 0) / 100 : 1),
    0,
  );
export const rate = (n: number, d: number) =>
  d ? Math.round((n * 1000) / d) / 10 + "%" : "0%";
export const audience = (x: Row, leads: Row[]) =>
  leads.filter(
    (l) =>
      l.data.consent === "Subscribed" &&
      l.score >= Number(x.data.minimum || 0) &&
      (!x.data.source || l.data.source === x.data.source) &&
      (!x.data.engagement || l.data.engagement === x.data.engagement) &&
      (!x.data.leadStatus || l.status === x.data.leadStatus),
  );
