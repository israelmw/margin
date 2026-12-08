import { chromium, type BrowserContext, type Page } from "@playwright/test";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const BASE_URL = process.env.DEMO_URL ?? "https://margin.patmos.io";
const RAW_DIR = path.resolve("video/out/raw");
const CLIP_DIR = path.resolve("video/public/clips");
mkdirSync(RAW_DIR, { recursive: true });
mkdirSync(CLIP_DIR, { recursive: true });

async function saveClip(page: Page, context: BrowserContext, name: string) {
  const video = page.video();
  await context.close();
  if (video) {
    const source = await video.path();
    copyFileSync(source, path.join(CLIP_DIR, `${name}.webm`));
  }
  console.log(`recorded ${name}`);
}

async function newContext(browser: Awaited<ReturnType<typeof chromium.launch>>, storagePath?: string) {
  return browser.newContext({
    viewport: { width: 1920, height: 1080 },
    storageState: storagePath,
    recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
  });
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const storagePath = path.resolve("video/out/state.json");

  // Establish an isolated demo session and record the healthy-looking product.
  {
    const context = await newContext(browser);
    const page = await context.newPage();
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await page.getByRole("link", { name: /Launch live demo/i }).first().click();
    await page.waitForURL("**/overview");
    await page.getByRole("button", { name: /Launch live demo/i }).click();
    await page.getByText("Revenue", { exact: true }).first().waitFor({ timeout: 90000 });
    await page.goto(`${BASE_URL}/profitability`, { waitUntil: "domcontentloaded" });
    await page.getByText("NS-BTL-025").first().click();
    await page.waitForURL(/\/products\//);
    await page.waitForTimeout(6500);
    await context.storageState({ path: storagePath });
    await saveClip(page, context, "product");
  }

  // The inbox before the investigation.
  {
    const context = await newContext(browser, storagePath);
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/inbox`, { waitUntil: "domcontentloaded" });
    await page.getByRole("row", { name: /INV-2401/ }).waitFor();
    await page.waitForTimeout(4500);
    await saveClip(page, context, "inbox");
  }

  // Real eve investigation, ending on the durable approval.
  let sessionId = "";
  {
    const context = await newContext(browser, storagePath);
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/inbox`, { waitUntil: "domcontentloaded" });
    const row = page.getByRole("row", { name: /INV-2401/ });
    await row.getByRole("button", { name: /Run investigation/i }).click();
    await page.waitForURL(/\/activity\?session=/, { timeout: 60000 });
    sessionId = new URL(page.url()).searchParams.get("session") ?? "";
    writeFileSync(path.resolve("video/out/session.txt"), sessionId);
    await page.waitForFunction(
      () => document.body.innerText.includes("Human approval required"),
      undefined,
      { timeout: 480000 },
    );
    await page.waitForTimeout(2500);
    await saveClip(page, context, "investigation");
  }

  // The exact decision, before and after a browser reload.
  {
    const context = await newContext(browser, storagePath);
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/approvals`, { waitUntil: "domcontentloaded" });
    await page.getByText("awaiting approval").first().waitFor({ timeout: 60000 });
    await page.waitForTimeout(4500);
    await saveClip(page, context, "decision");
  }
  {
    const context = await newContext(browser, storagePath);
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/approvals`, { waitUntil: "domcontentloaded" });
    await page.getByText("awaiting approval").first().waitFor({ timeout: 60000 });
    await page.waitForTimeout(1200);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByText("awaiting approval").first().waitFor({ timeout: 60000 });
    await page.waitForTimeout(4000);
    await saveClip(page, context, "durable");
  }

  // Approve from the approval center and wait for verified execution.
  {
    const context = await newContext(browser, storagePath);
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/approvals`, { waitUntil: "domcontentloaded" });
    await page.getByText("awaiting approval").first().waitFor({ timeout: 60000 });
    await page.getByText("The agent is paused on this exact payload.").waitFor({ timeout: 120000 });
    await Promise.all([
      page.waitForResponse(
        (response) => response.url().includes("/decide") && response.status() === 200,
        { timeout: 60000 },
      ),
      page.getByRole("button", { name: /Approve exact actions/i }).first().click(),
    ]);
    await page.getByText("executed").first().waitFor({ timeout: 240000 });
    await page.waitForTimeout(4000);
    await saveClip(page, context, "execution");
  }

  // The updated product and the scheduled follow-up.
  {
    const context = await newContext(browser, storagePath);
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/profitability`, { waitUntil: "domcontentloaded" });
    await page.getByText("NS-BTL-025").first().click();
    await page.waitForURL(/\/products\//);
    await page.getByText("$30.27").first().waitFor({ timeout: 60000 });
    await page.waitForTimeout(5000);
    await saveClip(page, context, "verified");
  }
  {
    const context = await newContext(browser, storagePath);
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/activity`, { waitUntil: "domcontentloaded" });
    await page.getByText("scheduled").first().waitFor({ timeout: 60000 });
    await page.waitForTimeout(5000);
    await saveClip(page, context, "schedule");
  }

  await browser.close();
  console.log("session", sessionId);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
