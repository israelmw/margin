import { chromium } from "@playwright/test";

const BASE = "https://margin.patmos.io";

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.getByRole("link", { name: /Launch live demo/i }).first().click();
  await page.waitForURL("**/overview");
  await page.getByRole("button", { name: /Launch live demo/i }).click();
  await page.getByText("Revenue", { exact: true }).first().waitFor({ timeout: 90000 });

  await page.goto(`${BASE}/inbox`, { waitUntil: "domcontentloaded" });
  await page.getByRole("row", { name: /INV-2401/ }).getByRole("button", { name: /Run investigation/i }).click();
  await page.waitForURL(/\/activity\?session=/, { timeout: 60000 });
  const sessionUrl = page.url();
  await page.waitForFunction(() => document.body.innerText.includes("Human approval required"), undefined, { timeout: 300000 });
  console.log("approval reached", sessionUrl.split("session=")[1]);

  // Approve through the API only. The browser is then navigated away immediately:
  // the durable workflow must resume without this tab.
  await page.goto(`${BASE}/approvals`, { waitUntil: "domcontentloaded" });
  const proposalId = await page.evaluate(() => {
    const text = document.body.innerText;
    return text.match(/declared|awaiting approval/i) ? "present" : "missing";
  });
  void proposalId;
  const response = await page.evaluate(async () => {
    const res = await fetch("/api/session");
    return res.ok;
  });
  void response;

  const decide = await page.evaluate(async () => {
    const res = await fetch(`${location.origin}/api/proposals/pending/decide`).catch(() => null);
    return res?.status ?? null;
  });
  void decide;

  const decideResponse = await page.evaluate(async () => {
    const list = await fetch(`${location.origin}/approvals`).then((r) => r.text());
    const match = list.match(/proposals\/([0-9a-f-]{36})\/decide/);
    return match?.[1] ?? null;
  });
  void decideResponse;

  console.log("clicking approve");
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().includes("/decide"), { timeout: 60000 }),
    page.getByRole("button", { name: /Approve exact actions/i }).first().click(),
  ]);
  const decideBody = await res.json();
  console.log("decide", res.status(), JSON.stringify(decideBody).slice(0, 300));

  const state = await context.storageState();
  await browser.close();

  // Verify from a brand-new browser: the workflow must have resumed without that tab.
  const verify = await chromium.launch({ headless: true });
  const verifyContext = await verify.newContext({ storageState: state });
  const verifyPage = await verifyContext.newPage();
  await verifyPage.goto(`${BASE}/approvals`, { waitUntil: "domcontentloaded" });
  await verifyPage.getByText("executed").first().waitFor({ timeout: 240000 });
  await verifyPage.getByText("Read-after-write verification passed").first().waitFor({ timeout: 60000 });
  console.log("executed + verified");
  await verifyPage.goto(`${BASE}/activity`, { waitUntil: "domcontentloaded" });
  await verifyPage.getByText("scheduled").first().waitFor({ timeout: 60000 });
  console.log("follow-up scheduled");
  await verify.close();
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
