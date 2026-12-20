# SmartCRM — Intelligent Lead Management System

Smarter Leads. Stronger Relationships. Better Sales.

SmartCRM helps a sales team choose its next call, see why a customer ranks highly, and track the handoff from inquiry to closed deal. All operational data lives in PostgreSQL.

## Local demo

With Docker and Compose v2 installed, run from the directory containing compose.yaml.

```sh
docker compose up --build
```

Wait for http://localhost:3000/api/health to show a working database. Open http://localhost:3000 and choose **Explore demo workspace**. The development profile grants administrator access to anyone who can reach this instance. Use a private computer and fictional data. The UI port binds to loopback. Default Compose generates database, signing and bootstrap secrets in a persistent volume. Use the same keys with the same database on restart. `docker compose down` retains the volumes.

A new demo database gets an administrator, a manager, two reps, 50 leads, 25 contacts, 15 companies, 20 deals, 30 tasks, 10 meetings, 5 campaigns, 7 templates and workflow settings. The scheduled sweep adds work for inactive customers and deadlines after startup. Set a password in Settings → Users for any demo rep you want to sign in as. Use the profile at the bottom of the sidebar to log out.

## Independent services

Use PostgreSQL 16, JDK 21, Maven 3.9, Node 22.12+ or 24, and npm. With a local PostgreSQL administrator, run `createuser -P crm` and `createdb -O crm smart`. Use the password you set for crm below. Flyway applies migrations on startup. In Bash from the project root run

```bash
export DB_URL=jdbc:postgresql://localhost:5432/smart DB_USER=crm
read -rsp 'PostgreSQL password ' DB_PASSWORD
export DB_PASSWORD
export ADMIN_EMAIL=admin@smartcrm.test
read -rsp 'New administrator password (12–72 bytes) ' ADMIN_PASSWORD
export ADMIN_PASSWORD
export JWT_SECRET="$(openssl rand -hex 32)"
export DEMO=true SPRING_PROFILES_ACTIVE=development MAIL_MODE=local
mvn package
java -jar target/smart-1.jar --server.address=127.0.0.1
```

In a second terminal run `cd web && npm ci && npm run dev`. Visit http://localhost:5173. Vite proxies /api to port 8080. For a single-process build, run `npm run build` in web and start the jar from the project root with `--spring.web.resources.static-locations=file:./web/dist/`. Access the app on port 8080. Hash routes work with a static file server. No browser secrets are required.

## Working with leads

1. Use Create → Lead. Set the source, engagement, contact details and owner. Use a full name. The backend splits at the first space for template variables.
2. Open the record to see the score, reasons, recommendations and timeline. Record meaningful interactions through Activity. Tasks and meetings also appear on Calendar.
3. Edit the status to Qualified, then choose Convert lead. This locks the original and opens a new deal with a related contact. Drag using the dotted grip in Deals or edit the stage. A lost deal needs a reason.
4. Compare source, owner, campaign and date cohorts in Analytics and export or print Reports. The dashboard defaults to records created in the last 30 days. Expected revenue is open value times entered probability. Conversion is converted leads divided by all leads in the selection. Campaign ROI uses won revenue less budget divided by budget. Monthly revenue uses the won date, falling back to the latest update for older records.
5. In Settings → Lead scoring edit weights, thresholds and personal domains. The version increases on persisted changes. The system reevaluates existing leads. Automation lets administrators toggle rules and customize labels, task delays and priority.

CSV import accepts a header row and up to 500 records per transaction. Use UTF-8. Customer columns include name, email, phone, business, title, industry, consent, owner, company and description. Use numeric database IDs for owner, company and campaign. Lead columns also include source, status, engagement, activity, due and campaign. Dates use YYYY-MM-DD. Status Converted requires the conversion workflow. Exported strings with spreadsheet formula prefixes are escaped. Example

```csv
name,email,phone,business,title,source,status,engagement,consent
Ada Rivera,ada@rivera.example,5550100,Rivera Labs,Director,Referral,New,High,Unknown
```

## Scoring and automation

The deterministic score is the sum of applicable weights clamped to 0–100. A business email adds 15, a company 10, a phone 10, a decision-making title 15. Referral adds 15, website 5 or event 10. Medium engagement adds 10 or high adds 25. Meaningful activity in the previous seven days adds 10. More than 30 days without activity subtracts 15, using creation as fallback. Defaults classify 0–39 as COLD, 40–69 as WARM and 70–100 as HOT. This measures rule fit. It has no statistical calibration.

A transition into HOT schedules a high-priority call. Assignment and stage changes notify owners. Hourly sweeps update aging scores, schedule reconnects after seven days, and check upcoming and overdue work. Each execution has a unique record, rule and event stamp. The record history includes score snapshots, workflow actions and stage changes.

## Email and campaigns

Default local mode stores a Local preview outcome without transmitting mail. Draft from a lead or contact, choose a template and review the expanded text. Template fields are {{first}}, {{last}}, {{company}}, {{rep}} and {{deal}}. Campaigns use explicit Subscribed consent plus optional score, source, status and engagement filters. Link a template, set Active, review eligible recipients and confirm to send. Campaign attribution comes from the explicit campaign field. Any matching customer record marked Unsubscribed blocks outbound mail.

For real mail, configure MAIL_MODE=smtp and SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and SMTP_FROM. The SMTP server must support authenticated STARTTLS. Sent indicates acceptance by the SMTP transport. No delivery, opens or clicks are inferred. Check failed messages in Emails. Repeating a campaign creates a fresh send.

## Architecture and storage

React, TypeScript, Vite, Tailwind, Router, React Hook Form, TanStack Query, Axios, Recharts, Lucide, dnd-kit and Papa Parse provide the web client. Spring Boot hosts a modular monolith with Spring Security, Hibernate, Spring Data JPA, Jakarta Validation, JDBC and Spring Mail. App handles auth and accounts, Api exposes transactional operations, Crm coordinates workflows, Scoring evaluates profiles and Seed initializes an empty database. The metadata fields of each entity use JSONB. The common relational item model uses indexed ownership, unique case-insensitive emails by customer type, foreign keys and optimistic versions. Events retain historical IDs when a record is deleted.

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : authenticates
    USERS ||--o{ ITEMS : owns
    USERS o|--o{ EVENTS : performs
    ITEMS o|--o{ ITEMS : parent
    ITEMS o|--o{ ITEMS : company
    ITEMS o|--o{ ITEMS : campaign
    ITEMS ||--o{ EVENTS : history
    ITEMS ||--o{ EXECUTIONS : triggers
```

## REST and security

The native backend exposes /swagger-ui/index.html and /v3/api-docs. Health is public at /api/health. Use same-origin requests with the X-CRM header set to 1 and retain cookies. For example

```sh
curl -c cookies -H 'X-CRM: 1' -X POST http://localhost:8080/api/auth/demo
curl -b cookies -H 'X-CRM: 1' 'http://localhost:8080/api/leads?sort=score&size=20&page=0'
```

Remove the cookie file after testing. Use a private directory. The demo endpoint only works with development, DEMO=true and local mail.

| Path under /api | Method and behavior |
|---|---|
| auth/login, auth/refresh, auth/logout | POST email and password for login. Refresh rotates the session. Logout revokes it. |
| auth, users | GET identity or scoped accounts. POST users creates or updates by id. |
| {kind} | GET with q, status, sort, page and size. POST a new record. |
| {kind}/{id} | GET, PUT the full record including version, or DELETE |
| {kind}/{id}/history | GET newest events first |
| leads/{id}/breakdown | GET current contributions and advice |
| leads/{id}/convert, leads/{id}/recalculate | POST |
| leads/import, contacts/import | POST a JSON array of parsed rows |
| leads/export | GET CSV |
| emails/{id}/send | POST a saved draft |
| dashboard, reports | GET the authorized workspace for aggregation |

Kinds include leads, contacts, companies, deals, tasks, meetings, activities, notes, campaigns, emails, email-templates, scoring-rules, automation-rules, notifications and settings. Some system resources restrict writes. A minimal lead body is

```json
{"name":"Ada Rivera","email":"ada@rivera.example","status":"New","data":{"source":"Referral","engagement":"High"}}
```

BCrypt hashes passwords. Access tokens are HMAC-signed JWTs with 15-minute expiry and a database session reference. Refresh cookies rotate after use and have seven-day expiry. Cookies are HttpOnly and SameSite Strict. A custom header is mandatory and cross-origin API calls are disallowed. Login throttling uses an in-memory per-address counter. Role checks use current account data on each request. Sales users see owned records, managers can manage reps and team records, and administrators control settings. The workspace models one team.

## Tests and deployment

- Run `mvn test` for boundary, time and configuration tests. Run `cd web && npm test` for client rules and `npm run build` for type checking and compilation.
- Run `npx playwright install chromium` then `npx playwright test` from web with the demo services running. Set CHROMIUM to an installed executable or BASE_URL to another private test instance. Use an isolated disposable database. Tests intentionally create accounts and customer records and temporarily edit scoring rules.
- For deployment use a **new** database and keys volume. Copy .env.example to .env, set a unique administrator email and strong password before first startup, keep production profile and DEMO=false, terminate TLS at a trusted reverse proxy and keep SECURE_COOKIE=true. In native deployments set a stable high-entropy JWT_SECRET. A changed bootstrap password does not reset existing accounts. Restrict direct backend access and protect Swagger. Store secrets outside version control. Back up and restore-test PostgreSQL and signing material. Keep local mail until the sender is approved.
- Health checks should confirm database connectivity and demo=false in production. The web container forwards API calls to the internal application. Configure trusted proxy client addresses and distributed rate limits at the edge before public use.

## Verification and remaining work

Native PostgreSQL, Java and Chromium were used for verification. Docker Compose configuration validation passed. The Docker daemon exhausted storage extracting Java layers, so the container startup path remains unverified. SMTP transport needs a real provider for live verification.

The implementation uses one typed items table with JSONB extensions and one role per account instead of fully normalized module and role junction tables. Filtering, chart aggregation and table paging use the authorized workspace snapshot in the UI. The list API also loads scoped rows before paging. For large workspaces move these operations into paged SQL projections. Charts use current states grouped by creation date. Some campaign and source filters require a direct link. The mobile web manifest supports standalone launch, with no offline data cache. Bulk UI changes and campaign sends are sequential and may partially finish. Future work includes queued idempotent email delivery, hosted unsubscribe links, more granular profile and event validation, wider automated coverage, accessibility review, production security review and load testing.
