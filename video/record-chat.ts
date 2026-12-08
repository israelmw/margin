import { chromium, type BrowserContext, type Page } from "@playwright/test";
import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const BASE_URL = process.env.DEMO_URL ?? "https://margin.patmos.io";
const RAW_DIR = path.resolve("video/out/raw");
const CLIP_DIR = path.resolve("video/public/clips");
mkdirSync(RAW_DIR, { recursive: true });

async function saveClip(page: Page, context: BrowserContext, name: string) {
  const video = page.video();
  await context.close();
  if (video) copyFileSync(await video.path(), path.join(CLIP_DIR, `${name}.webm`));
  console.log(`recorded ${name}`);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const storagePath = path.resolve("video/out/chat-state.json");
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
  });
  const page = await context.newPage();
  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await page.getByRole("link", { name: /Launch live demo/i }).first().click();
  await page.waitForURL("**/overview");
  await page.getByRole("button", { name: /Launch live demo/i }).click();
  await page.getByText("Revenue", { exact: true }).first().waitFor({ timeout: 90000 });
  await context.storageState({ path: storagePath });

  const chatContext = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    storageState: storagePath,
    recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
  });
  const chat = await chatContext.newPage();
  await chat.goto(`${BASE_URL}/chat`, { waitUntil: "domcontentloaded" });
  await chat.getByPlaceholder("Ask about a product, invoice or margin…").fill(
    "What does a $13 landed cost do to NS-BTL-025?",
  );
  await chat.keyboard.press("Enter");
  await chat.waitForFunction(
    () =>
      document.body.innerText.includes("4%") &&
      !document.body.innerText.includes("Margin is investigating…"),
    undefined,
    { timeout: 300000 },
  );
  await chat.waitForTimeout(5000);
  await saveClip(chat, chatContext, "chat");

  const connectionsContext = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    storageState: storagePath,
    recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
  });
  const connections = await connectionsContext.newPage();
  await connections.goto(`${BASE_URL}/connections`, { waitUntil: "domcontentloaded" });
  await connections.getByText("Connect Shopify").waitFor({ timeout: 60000 });
  await connections.waitForTimeout(5000);
  await saveClip(connections, connectionsContext, "connections");

  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
