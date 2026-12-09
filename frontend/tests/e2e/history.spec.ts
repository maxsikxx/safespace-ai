import { test, expect } from "@playwright/test";

test("storage failure keeps the result and manual retry stores it once", async ({
  page,
}) => {
  await page.goto("/analyze");
  await page.getByRole("button", { name: "РУС", exact: true }).click();
  await page.locator("#history-autosave").check();
  await expect(page.locator("#history-autosave")).toBeEnabled();
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === "analyses") {
        IDBObjectStore.prototype.put = original;
        throw new DOMException("Synthetic storage quota", "QuotaExceededError");
      }
      return key === undefined
        ? original.call(this, value)
        : original.call(this, value, key);
    };
  });
  await page.locator("#analysis-text").fill("Сен ақымақсың");
  await page.locator('input[name="consent"]').check();
  await page.getByRole("button", { name: "Анализ", exact: true }).click();
  await expect(page.locator(".result")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("сохранить");
  await page.locator(".save-panel input[type=checkbox]").check();
  await page
    .getByRole("button", { name: "Сохранить в историю", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Сохранено", exact: true }),
  ).toBeDisabled();
  await page.goto("/statistics");
  await expect(page.getByTestId("statistics-personal")).toHaveText("1");
  await page.reload();
  await expect(page.getByTestId("statistics-personal")).toHaveText("1");
});

test("examples, real autosave, reload, cross-tab counts, filtering and deletion", async ({
  page,
  context,
}) => {
  await page.goto("/statistics");
  await page.getByRole("button", { name: "РУС", exact: true }).click();
  await expect(page.getByTestId("statistics-total")).toHaveText("6");
  await expect(page.getByTestId("statistics-personal")).toHaveText("0");
  await page.reload();
  await expect(page.getByTestId("statistics-total")).toHaveText("6");
  const analyzer = await context.newPage();
  await analyzer.goto("/analyze");
  await analyzer.locator("#history-autosave").check();
  await expect(analyzer.locator("#history-autosave")).toBeChecked();
  await analyzer.locator("#analysis-text").fill("Сен ақымақсың");
  await analyzer.locator('input[name="consent"]').check();
  await analyzer.getByRole("button", { name: "Анализ", exact: true }).click();
  await expect(
    analyzer.getByText("Результат сохранён в историю. Статистика обновлена.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.getByTestId("statistics-total")).toHaveText("7");
  await expect(page.getByTestId("statistics-personal")).toHaveText("1");
  await analyzer.reload();
  await expect(analyzer.locator("#history-autosave")).toBeChecked();
  await analyzer
    .locator("#analysis-text")
    .fill("Бүгін өте әдемі көрініп тұрсың");
  await analyzer.locator('input[name="consent"]').check();
  await analyzer.getByRole("button", { name: "Анализ", exact: true }).click();
  await expect(
    analyzer.getByRole("button", { name: "Сохранено", exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("statistics-total")).toHaveText("8");
  await expect(page.getByTestId("statistics-personal")).toHaveText("2");
  await page
    .getByLabel("Какие записи показывать?", { exact: true })
    .selectOption("analysis");
  await expect(page.getByTestId("statistics-total")).toHaveText("2");
  await page
    .getByRole("link", { name: "Открыть результат", exact: true })
    .first()
    .click();
  await expect(page.locator(".history-record .result")).toHaveCount(1);
  await page
    .getByLabel("Какие записи показывать?", { exact: true })
    .selectOption("analysis");
  await expect(page.locator(".history-record")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Удалить запись", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Подтвердить", exact: true }).click();
  await expect(page.locator(".history-record")).toHaveCount(1);
  await page.goto("/statistics");
  await expect(page.getByTestId("statistics-total")).toHaveText("7");
  await page
    .getByRole("button", {
      name: "Удалить демонстрационные записи",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Подтвердить", exact: true }).click();
  await expect(page.getByTestId("statistics-total")).toHaveText("1");
  await page.reload();
  await expect(page.getByTestId("statistics-total")).toHaveText("1");
  await page.goto("/privacy");
  await page
    .getByRole("button", { name: "Удалить всю локальную историю", exact: true })
    .click();
  await page.getByRole("button", { name: "Подтвердить", exact: true }).click();
  await page.goto("/history");
  await expect(page.locator(".history-record")).toHaveCount(0);
  await expect(page.locator("#history-autosave")).not.toBeChecked();
  await page.reload();
  await expect(page.locator(".history-record")).toHaveCount(0);
  await expect(analyzer.locator("#history-autosave")).not.toBeChecked();
});

test("manual saving remains explicit and failed analyses never increase counts", async ({
  page,
}) => {
  await page.goto("/statistics");
  await page.getByRole("button", { name: "РУС", exact: true }).click();
  await expect(page.getByTestId("statistics-total")).toHaveText("6");
  await page.goto("/analyze");
  await expect(page.locator("#history-autosave")).not.toBeChecked();
  await page.locator("#analysis-text").fill("Сен ақымақсың");
  await page.locator('input[name="consent"]').check();
  await page.getByRole("button", { name: "Анализ", exact: true }).click();
  await expect(
    page.getByText("Результат пока не сохранён.", { exact: false }),
  ).toBeVisible();
  await page.goto("/statistics");
  await expect(page.getByTestId("statistics-total")).toHaveText("6");
  await page.goto("/analyze");
  await page.locator("#history-autosave").check();
  await page.route("**/api/v1/analysis", (route) =>
    route.fulfill({
      status: 503,
      json: {
        success: false,
        error: { code: "AI_QUOTA", message: "Тестовая квота" },
      },
    }),
  );
  await page.locator("#analysis-text").fill("Синтетический текст");
  await page.locator('input[name="consent"]').check();
  await page.getByRole("button", { name: "Анализ", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Тестовая квота");
  await page.goto("/statistics");
  await expect(page.getByTestId("statistics-total")).toHaveText("6");
  await expect(page.getByTestId("statistics-personal")).toHaveText("0");
});
