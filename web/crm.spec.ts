import { test, expect } from "@playwright/test";
test("customer lifecycle", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Explore demo workspace").click();
  await page.getByRole("link", { name: "Leads", exact: true }).click();
  await page.getByText("New Lead", { exact: true }).click();
  const name = "Casey " + Date.now();
  await page.getByLabel("Full name").fill(name);
  await page
    .getByLabel("Email", { exact: true })
    .fill("casey" + Date.now() + "@sample.test");
  await page.getByLabel("Phone").fill("5550100");
  await page.getByLabel("Job title").fill("CTO");
  await page.getByLabel("Source", { exact: true }).selectOption("Referral");
  await page.getByLabel("Engagement").selectOption("High");
  await page
    .getByRole("combobox", { name: "Owner", exact: true })
    .selectOption({ label: "Jordan Lee" });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByText("Lead score", { exact: false }).first(),
  ).toBeVisible();
  await expect(page.getByText("Call hot lead · " + name)).toBeVisible();
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await page.getByLabel("Status", { exact: true }).selectOption("Qualified");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Convert lead" }).click();
  await expect(
    page.getByRole("heading", { name: name + " opportunity" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await page.getByLabel("Value", { exact: true }).fill("13131");
  await page.getByLabel("Status", { exact: true }).selectOption("Closed Won");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByText("Closed Won", { exact: true }).first(),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Closed Won", { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole("link", { name: "Analytics", exact: true }).click();
  await expect(page.getByText("Won revenue", { exact: true })).toBeVisible();
});
test("phone and global search", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByText("Explore demo workspace").click();
  await page.getByLabel("Global search").fill("Olivia");
  await page.locator(".popover a").first().click();
  await expect(page.locator("h1")).toContainText("Olivia");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("API permissions, atomic imports, history, automation and local mail", async ({
  request,
}) => {
  const headers = { "X-CRM": "1" };
  const post = (path, data = {}) =>
    request.post("/api/" + path, { headers, data });
  const get = (path) => request.get("/api/" + path, { headers });
  expect((await get("leads")).status()).toBe(401);
  expect((await post("auth/demo")).ok()).toBeTruthy();
  const name = "Test" + Date.now(),
    email = name + "@example.test",
    data = {
      source: "Referral",
      engagement: "High",
      phone: "555",
      title: "Director",
      consent: "Subscribed",
    };
  const lead = { name, email, data };
  expect(
    (
      await post("leads/import", [
        lead,
        { ...lead, email: email.toUpperCase() },
      ])
    ).status(),
  ).toBe(409);
  expect((await (await get("leads?q=" + name)).json()).length).toBe(0);
  const x = await (await post("leads", lead)).json();
  expect(x.score).toBe(80);
  await post("leads/" + x.id + "/recalculate");
  expect((await (await get("tasks?q=" + name)).json()).length).toBe(1);
  const draft = await (
    await post("emails", {
      name: "Hello",
      parent: x.id,
      data: { body: "Hello" },
    })
  ).json();
  expect(
    (await (await post("emails/" + draft.id + "/send")).json()).status,
  ).toBe("Local preview");
  expect((await post("emails/" + draft.id + "/send")).ok()).toBeFalsy();
  const password = crypto.randomUUID();
  expect(
    (
      await post("users", {
        name,
        email,
        role: "Sales",
        password,
        active: true,
      })
    ).ok(),
  ).toBeTruthy();
  await post("auth/logout");
  expect((await post("auth/login", { email, password })).ok()).toBeTruthy();
  expect((await get("leads/" + x.id)).status()).toBe(403);
  expect((await post("leads", { ...lead, owner: 1 })).status()).toBe(403);
  expect(
    (
      await post("users", {
        name,
        email,
        role: "Admin",
        password,
        active: true,
      })
    ).status(),
  ).toBe(403);
  expect((await post("auth/refresh")).ok()).toBeTruthy();
});
test("rule versions, campaign consent and transactional changes", async ({
  request,
}) => {
  const headers = { "X-CRM": "1" };
  const post = (path, data = {}) =>
    request.post("/api/" + path, { headers, data });
  const get = async (path) =>
    (await request.get("/api/" + path, { headers })).json();
  const put = (path, data) => request.put("/api/" + path, { headers, data });
  await post("auth/demo");
  const [rule] = await get("scoring-rules");
  const updated = await put("scoring-rules/" + rule.id, {
    ...rule,
    data: { ...rule.data, Website: "6" },
  });
  expect(updated.ok()).toBeTruthy();
  const latest = await updated.json();
  expect(latest.version).toBeGreaterThan(rule.version);
  expect((await put("scoring-rules/" + rule.id, rule)).ok()).toBeFalsy();
  expect(
    (
      await put("scoring-rules/" + rule.id, { ...latest, data: rule.data })
    ).ok(),
  ).toBeTruthy();
  const [c] = await get("campaigns");
  const lead = (await get("leads")).find(
    (l) => l.data.consent !== "Subscribed",
  );
  const e = await (
    await post("emails", {
      name: "Campaign",
      parent: lead.id,
      campaign: c.id,
      data: { body: "Invitation" },
    })
  ).json();
  expect((await post("emails/" + e.id + "/send")).ok()).toBeFalsy();
  expect((await get("emails/" + e.id)).status).toBe("Draft");
  const [won] = await get("deals?status=Closed%20Won");
  expect(won.status).toBe("Closed Won");
  expect((await get("deals/" + won.id + "/history")).length).toBeGreaterThan(0);
});
test("navigation and entry forms", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByText("Explore demo workspace").click();
  await expect(page.getByText("Lead generation")).toBeVisible();
  for (let path of [
    "companies",
    "contacts",
    "deals",
    "tasks",
    "calendar",
    "campaigns",
    "emails",
    "email-templates",
    "automation-rules",
    "reports",
    "settings",
    "scoring-rules",
    "users",
    "profile",
    "notifications",
    "leads/new",
    "contacts/new",
    "deals/new",
    "companies/new",
    "tasks/new",
    "meetings/new",
    "campaigns/new",
    "emails/new",
  ]) {
    await page.goto("/#/" + path);
    await expect(page.locator(".content h1")).toBeVisible();
    await expect(page.locator(".content h1")).not.toHaveText("Page not found");
  }
  expect(errors).toEqual([]);
});
