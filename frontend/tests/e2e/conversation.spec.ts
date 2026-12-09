import { test, expect } from "@playwright/test";

test("long conversations remain open and send bounded context", async ({
  page,
}) => {
  const sizes: number[] = [];
  await page.goto("/assistant");
  await page.getByRole("button", { name: "РУС", exact: true }).click();
  await page.route("**/api/v1/chat", (route) => {
    const body = route.request().postDataJSON();
    sizes.push(body.messages.length);
    return route.fulfill({
      json: {
        success: true,
        data: {
          reply_kk: "Синтетический ответ для проверки длинного разговора.",
          kind: "generated",
          urgent_help_recommended: false,
        },
      },
    });
  });
  await page.getByRole("checkbox").check();
  for (let i = 0; i < 16; i++) {
    await page.locator("#chat-message").fill(`Продолжение разговора ${i}`);
    await page.getByRole("button", { name: "Отправить", exact: true }).click();
    await expect(page.locator(".message.assistant")).toHaveCount(i + 2);
  }
  expect(Math.max(...sizes)).toBeLessThanOrEqual(15);
  expect(sizes.length).toBe(16);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.locator("#chat-message").fill("Можно продолжить");
  await expect(
    page.getByRole("button", { name: "Отправить", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByText(
      "В длинной переписке помощник учитывает начало и последние сообщения. Важные детали из середины разговора можно напомнить.",
      { exact: true },
    ),
  ).toBeVisible();
});

test("rate cooldown continues labeled local support without repeated API calls", async ({
  page,
}) => {
  let requests = 0;
  await page.goto("/assistant");
  await page.getByRole("button", { name: "РУС", exact: true }).click();
  await page.route("**/api/v1/chat", (route) => {
    requests++;
    return route.fulfill({
      status: 429,
      json: {
        success: false,
        error: { code: "RATE_LIMIT", message: "test limit" },
      },
    });
  });
  await page.getByRole("checkbox").check();
  await page.locator("#chat-message").fill("Не хочу идти в школу, меня буллят");
  await page.getByRole("button", { name: "Отправить", exact: true }).click();
  await expect(page.getByRole("log")).toContainText("Когда это началось?");
  await page.locator("#chat-message").fill("Две недели назад");
  await page.getByRole("button", { name: "Отправить", exact: true }).click();
  await expect(page.getByRole("log")).toContainText("Это одноклассники");
  await expect(
    page.getByText("Подготовленная поддержка • не ответ AI", { exact: true }),
  ).toHaveCount(2);
  expect(requests).toBe(1);
  await expect(page.getByRole("alert")).toHaveCount(0);
});
