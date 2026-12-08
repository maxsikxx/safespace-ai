import { test, expect } from "@playwright/test";

test("Russian selection persists and every route is translated", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "РУС", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.locator("h1")).toContainText("Безопасная цифровая среда");
  for (const route of [
    "/analyze",
    "/assistant",
    "/assessment",
    "/assistance",
    "/resources",
    "/help-centers",
    "/history",
    "/statistics",
    "/privacy",
    "/about",
    "/unknown",
  ]) {
    await page.goto(route);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "ru");
    await expect(page.getByText("Загрузка…", { exact: true })).toHaveCount(0);
    const body = await page.locator("main").innerText();
    expect(body, route).not.toMatch(/[ӘәҒғҚқҢңӨөҰұҮүҺһІі]/);
  }
  await page.goto("/resources");
  await page.getByRole("searchbox").fill("пароль");
  await expect(
    page.getByRole("heading", {
      name: "Как защитить аккаунт в социальной сети?",
    }),
  ).toBeVisible();
  await page.goto("/assistant");
  await page.getByLabel("Ваше сообщение", { exact: true }).fill("Мой черновик");
  await page.getByRole("button", { name: "ҚАЗ", exact: true }).click();
  await expect(page.getByLabel("Хабарламаңыз", { exact: true })).toHaveValue(
    "Мой черновик",
  );
  await expect(page.locator("html")).toHaveAttribute("lang", "kk");
});

test("chat request uses Russian and stops waiting within five seconds", async ({
  page,
}) => {
  await page.goto("/assistant");
  await page.getByRole("button", { name: "РУС", exact: true }).click();
  let locale = "";
  await page.route("**/api/v1/chat", async (route) => {
    locale = route.request().postDataJSON().locale;
    // Deliberately never answer: the browser deadline must abort the request.
    await new Promise((resolve) => setTimeout(resolve, 6000));
    await route.abort().catch(() => {});
  });
  await page.getByRole("checkbox").check();
  await page.getByLabel("Ваше сообщение", { exact: true }).fill("Мне тревожно");
  await page.getByRole("button", { name: "Отправить", exact: true }).click();
  await expect(
    page.getByText("Подготовленная поддержка • не ответ AI", { exact: true }),
  ).toBeVisible({ timeout: 5500 });
  expect(locale).toBe("ru");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(
    page.getByLabel("Ваше сообщение", { exact: true }),
  ).toBeEnabled();
});
