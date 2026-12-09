import { expect, test } from "@playwright/test";

test("demo golden path: invoice → durable approval → execution → verification", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Your sales are growing/i })).toBeVisible();

  await page.getByRole("link", { name: /Launch live demo/i }).first().click();
  await page.waitForURL("**/overview");
  await page.getByRole("button", { name: /Launch live demo/i }).click();

  await expect(page.getByText("Revenue", { exact: true }).first()).toBeVisible({ timeout: 90000 });
  await expect(page.getByText("Northstar Supply").first()).toBeVisible();

  await page.goto("/inbox");
  const invoiceRow = page.getByRole("row", { name: /INV-2401/ });
  await expect(invoiceRow).toBeVisible();
  await invoiceRow.getByRole("button", { name: /Run investigation/i }).click();

  await page.waitForURL(/\/activity\?session=/, { timeout: 60000 });
  await expect(page.getByText("Human approval required")).toBeVisible({ timeout: 480000 });

  // A browser reload must not lose the durable approval.
  await page.reload();
  await expect(page.getByText("Human approval required")).toBeVisible({ timeout: 60000 });

  await Promise.all([
    page.waitForResponse(
      (response) => response.url().includes("/decide") && response.status() === 200,
      { timeout: 60000 },
    ),
    page.getByRole("button", { name: /Approve exact actions/i }).click(),
  ]);

  // The agent resumes, executes both adapter mutations and verifies them.
  await page.goto("/profitability");
  await page.getByText("NS-BTL-025").first().click();
  await page.waitForURL(/\/products\//, { timeout: 30000 });
  await expect(page.getByText("$30.27").first()).toBeVisible({ timeout: 180000 });
  await expect(page.getByText("$13.00").first()).toBeVisible();

  await page.goto("/approvals");
  await expect(page.getByText("executed").first()).toBeVisible({ timeout: 30000 });
  await expect(page.getByText("Read-after-write verification passed").first()).toBeVisible();

  await page.goto("/activity");
  await expect(page.getByText("scheduled").first()).toBeVisible({ timeout: 30000 });
});
