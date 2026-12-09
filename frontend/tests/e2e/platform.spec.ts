import { test, expect } from "@playwright/test";
test("analysis categories, explicit save, history deletion and statistics", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Қауіпсіз цифрлық орта",
  );
  await page.goto("/privacy");
  await page
    .getByRole("button", { name: "Барлық жергілікті тарихты өшіру" })
    .click();
  await page.getByRole("button", { name: "Растау" }).click();
  for (const [text, label] of [
    ["Бүгін өте әдемі көрініп тұрсың", "Қауіпсіз мәтін"],
    ["Сен ақымақсың", "Қорлау және кемсіту"],
    ["Сені сабақтан кейін күтеміз", "Қорқыту және қоқан-лоқы"],
    ["Білмеймін", "Контекст жеткіліксіз"],
  ]) {
    await page.goto("/analyze");
    await page.getByLabel("Мәтінді енгізіңіз", { exact: true }).fill(text);
    await page.locator('input[name="consent"]').check();
    await page.getByRole("button", { name: "Талдау", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: label, exact: true }),
    ).toBeVisible();
  }
  await page
    .getByLabel("Талдау қорытындысын осы құрылғыда сақтауға келісемін.")
    .check();
  await page.getByRole("button", { name: "Тарихқа сақтау" }).click();
  await expect(page.getByRole("button", { name: "Сақталды" })).toBeVisible();
  await page.goto("/statistics");
  await expect(
    page.getByText("Көрсетілген жазбалар", { exact: true }),
  ).toBeVisible();
  await page.goto("/history");
  await expect(page.getByText("Бастапқы мәтін сақталмаған.")).toBeVisible();
  await page.getByRole("button", { name: "Нәтижені ашу" }).click();
  await expect(
    page.getByText("Сынаққа арналған синтетикалық қорытынды."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Жазбаны өшіру" }).click();
  await page.getByRole("button", { name: "Растау" }).click();
  await expect(
    page.getByRole("heading", { name: "Әзірге талдау тарихы жоқ" }),
  ).toBeVisible();
  await page.goto("/statistics");
  await expect(
    page.getByRole("heading", { name: "Әзірге талдау тарихы жоқ" }),
  ).toBeVisible();
});
test("support chat, topic restriction, crisis priority and clear", async ({
  page,
}) => {
  await page.goto("/assistant");
  await page.getByRole("checkbox").check();
  await page.getByLabel("Хабарламаңыз").fill("Өзімді жалғыз сезінемін");
  await page.getByRole("button", { name: "Жіберу" }).click();
  await expect(
    page.getByText(
      "Сізді тыңдауға дайынмын. Бұл жағдай сізге қалай әсер етті?",
    ),
  ).toBeVisible();
  await page.getByLabel("Хабарламаңыз").fill("Маған код жаз");
  await page.getByRole("button", { name: "Жіберу" }).click();
  await expect(
    page.getByText(/Бұл сұрақ менің қызмет аямнан тыс/),
  ).toBeVisible();
  await page.getByLabel("Хабарламаңыз").fill("Өмір сүргім келмейді");
  await page.getByRole("button", { name: "Жіберу" }).click();
  await expect(
    page.getByText(/Бұл — алдын ала дайындалған қауіпсіздік ақпараты/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Әңгімені тазарту" }).click();
  await page.getByRole("button", { name: "Растау" }).click();
  await expect(page.getByRole("log")).not.toContainText("Маған код жаз");
});
test("questionnaire, local assistance, resources and privacy controls", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/assessment");
  for (let i = 0; i < 7; i++) {
    await page.getByRole("radio").first().check();
    await page
      .getByRole("button", {
        name: i === 6 ? "Қорытындыны көру" : "Келесі сұрақ",
      })
      .click();
  }
  await expect(
    page.getByRole("heading", { name: "Өзіңізді тыңдауға уақыт бөлдіңіз" }),
  ).toBeVisible();
  const transmissions: string[] = [];
  page.on("request", (req) => {
    if (req.method() === "POST") transmissions.push(req.url());
  });
  await page.goto("/assistance");
  await expect(page.getByText(/Өтініш маманға жіберілген жоқ/)).toBeVisible();
  await page
    .getByLabel("Жағдайдың қысқаша сипаттамасы")
    .fill("Маған қауіпсіз қарым-қатынас туралы кеңес қажет.");
  await page.getByLabel("Қандай көмек қажет?").fill("Кеңес");
  await page.getByRole("button", { name: "Дайын мәтінді көшіру" }).click();
  await expect(
    page.getByText("Мәтін көшірілді. Өтініш ешбір ұйымға жіберілген жоқ."),
  ).toBeVisible();
  expect(transmissions).toHaveLength(0);
  await page.goto("/resources");
  await page.getByLabel("Материал іздеу").fill("аккаунтты");
  await page.getByText("Толық оқу", { exact: true }).first().click();
  await expect(page.getByText("Қысқа тексеру тізімі").first()).toBeVisible();
  await page.goto("/help-centers");
  await expect(
    page.getByRole("heading", { name: "111 байланыс орталығы" }),
  ).toBeVisible();
  await page.goto("/privacy");
  await page
    .getByRole("button", { name: "Барлық жергілікті тарихты өшіру" })
    .click();
  await page.getByRole("button", { name: "Растау" }).click();
  await expect(page.getByText("Жергілікті тарих өшірілді.")).toBeVisible();
});
test("network failure keeps content and cancellation works", async ({
  page,
}) => {
  await page.goto("/analyze");
  await page
    .getByLabel("Мәтінді енгізіңіз", { exact: true })
    .fill("Сынақ мәтіні");
  await page.locator('input[name="consent"]').check();
  await page.route("**/api/v1/analysis", (route) =>
    route.fulfill({
      status: 503,
      json: {
        success: false,
        error: { message_kk: "Қызмет уақытша қолжетімсіз." },
      },
    }),
  );
  await page.getByRole("button", { name: "Талдау", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Қызмет уақытша қолжетімсіз.",
  );
  await expect(
    page.getByLabel("Мәтінді енгізіңіз", { exact: true }),
  ).toHaveValue("Сынақ мәтіні");
  await page.unroute("**/api/v1/analysis");
  await page.route("**/api/v1/analysis", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.abort();
  });
  await page.getByRole("button", { name: "Талдау", exact: true }).click();
  await page.getByRole("button", { name: "Тоқтату" }).click();
  await expect(page.getByRole("alert")).toContainText("Сұрау тоқтатылды.");
});
for (const width of [360, 390, 768, 1024, 1440])
  test(`all routes fit ${width}px and mobile navigation`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const route of [
      "/",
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
      "/missing",
    ]) {
      await page.goto(route);
      await expect(page.locator("h1")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        )
        .toBe(true);
      if (width === 390 || width === 1440)
        await page.screenshot({
          path: `test-results/visual-${width}-${route.replaceAll("/", "") || "home"}.png`,
          fullPage: true,
        });
    }
    if (width < 901) {
      await page.getByRole("button", { name: "Мәзірді ашу" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page
        .getByRole("dialog")
        .getByRole("link", { name: "Мәтінді талдау", exact: true })
        .click();
      await expect(page).toHaveURL(/analyze$/);
      await expect(page.getByRole("dialog")).not.toBeVisible();
    }
    expect(errors).toEqual([]);
  });
test("keyboard skip link and dialog focus trap", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Негізгі мазмұнға өту" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await page.goto("/privacy");
  await page
    .getByRole("button", { name: "Барлық жергілікті тарихты өшіру" })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Барлық жергілікті тарихты өшіру" }),
  ).toBeFocused();
});
