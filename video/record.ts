import { chromium, type BrowserContext, type Page } from "@playwright/test";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const BASE_URL = process.env.DEMO_URL ?? "https://margin-patmosio.vercel.app";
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
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const storagePath = path.resolve("video/out/state.json");
  let sessionId = "";

  // Scene 2: overview and the apparently profitable product.
  {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    const page = await context.newPage();
    await page.goto(BASE_URL);
    await page.getByRole("link", { name: /Launch live demo/i }).first().click();
    await page.waitForURL("**/overview");
    await page.getByRole("button", { name: /Launch live demo/i }).click();
    await page.getByText("Revenue", { exact: true }).first().waitFor({ timeout: 90000 });
    await page.waitForTimeout(2500);
    await page.goto(`${BASE_URL}/profitability`);
    await page.getByText("NS-BTL-025").first().click();
    await page.waitForURL(/\/products\//);
    await page.waitForTimeout(4500);
    await context.storageState({ path: storagePath });
    await saveClip(page, context, "dashboard");
  }

  // Scene 3: real eve investigation from invoice to durable approval.
  {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      storageState: storagePath,
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/inbox`);
    const row = page.getByRole("row", { name: /INV-2401/ });
    await row.getByRole("button", { name: /Run investigation/i }).click();
    await page.waitForURL(/\/activity\?session=/, { timeout: 60000 });
    sessionId = new URL(page.url()).searchParams.get("session") ?? "";
    writeFileSync(path.resolve("video/out/session.txt"), sessionId);
    await page.getByText("Human approval required").waitFor({ timeout: 480000 });
    await page.waitForTimeout(3000);
    await saveClip(page, context, "investigation");
  }

  // Scene 5: approval survives a browser reload.
  {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      storageState: storagePath,
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/activity?session=${encodeURIComponent(sessionId)}`, {
      waitUntil: "domcontentloaded",
    });
    await page.getByText("Human approval required").waitFor({ timeout: 240000 });
    await page.waitForTimeout(2000);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByText("Human approval required").waitFor({ timeout: 240000 });
    await page.waitForTimeout(4000);
    await saveClip(page, context, "approval");
  }

  // Scene 6: approve, resume, execute and verify.
  {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      storageState: storagePath,
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/activity?session=${encodeURIComponent(sessionId)}`, {
      waitUntil: "domcontentloaded",
    });
    await page.getByText("Human approval required").waitFor({ timeout: 240000 });
    await page.getByRole("button", { name: /Approve exact actions/i }).click();
    await page.waitForTimeout(8000);
    await page.goto(`${BASE_URL}/approvals`, { waitUntil: "domcontentloaded" });
    await page.getByText("executed").first().waitFor({ timeout: 240000 });
    await page.waitForTimeout(4000);
    await saveClip(page, context, "execution");
  }

  // Scene 7: scheduled follow-up.
  {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      storageState: storagePath,
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/activity`, { waitUntil: "domcontentloaded" });
    await page.getByText("scheduled").first().waitFor({ timeout: 60000 });
    await page.waitForTimeout(5000);
    await saveClip(page, context, "schedule");
  }

  await browser.close();
  console.log("Recorded clips:", ["dashboard", "investigation", "approval", "execution", "schedule"].join(", "));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
