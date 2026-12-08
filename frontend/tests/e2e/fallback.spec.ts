import { test, expect } from "@playwright/test";

test("provider quota becomes prepared support and the next message remains possible", async ({
  page,
}) => {
  await page.goto("/assistant");
  await page.getByRole("button", { name: "РУС", exact: true }).click();
  await page.route("**/api/v1/chat", (route) =>
    route.fulfill({
      status: 503,
      json: {
        success: false,
        error: { code: "AI_QUOTA", message: "synthetic quota" },
      },
    }),
  );
  await page.getByRole("checkbox").check();
  await page.getByLabel("Ваше сообщение", { exact: true }).fill("Мне одиноко");
  await page.getByRole("button", { name: "Отправить", exact: true }).click();
  await expect(
    page.getByText("Подготовленная поддержка • не ответ AI", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page
    .getByLabel("Ваше сообщение", { exact: true })
    .fill("Хочу поговорить");
  await expect(
    page.getByRole("button", { name: "Отправить", exact: true }),
  ).toBeEnabled();
});

test("offline crisis uses local safety information without a generated claim", async ({
  page,
}) => {
  await page.goto("/assistant");
  await page.getByRole("button", { name: "РУС", exact: true }).click();
  await page.route("**/api/v1/chat", (route) =>
    route.abort("internetdisconnected"),
  );
  await page.getByRole("checkbox").check();
  await page
    .getByLabel("Ваше сообщение", { exact: true })
    .fill("Я не хочу жить");
  await page.getByRole("button", { name: "Отправить", exact: true }).click();
  await expect(page.getByRole("log")).toContainText(
    "Вы сейчас в безопасном месте?",
  );
  await expect(page.getByRole("log")).toContainText("112 или 103");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("explicit cancellation does not manufacture a support reply", async ({
  page,
}) => {
  await page.goto("/assistant");
  await page.getByRole("button", { name: "РУС", exact: true }).click();
  await page.route("**/api/v1/chat", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await route.abort().catch(() => {});
  });
  await page.getByRole("checkbox").check();
  await page.getByLabel("Ваше сообщение", { exact: true }).fill("Мне грустно");
  await page.getByRole("button", { name: "Отправить", exact: true }).click();
  await page.getByRole("button", { name: "Остановить", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Запрос остановлен");
  await expect(
    page.getByText("Подготовленная поддержка • не ответ AI", { exact: true }),
  ).toHaveCount(0);
});
