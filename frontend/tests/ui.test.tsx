import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import Analyzer, { Result } from "../src/features/analyzer/Analyzer";
import Assistant from "../src/features/assistant/Assistant";
import Assessment from "../src/features/assessment/Assessment";
import App from "../src/App";
import { result } from "./fixtures";
function mount(node: ReactNode) {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  );
}
function mockApi(enabled = true) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          success: true,
          data: {
            ai_enabled: enabled,
            max_input_chars: 5000,
            max_chat_messages: 24,
          },
        }),
        { status: 200 },
      ),
  );
}
describe("application interactions", () => {
  it("shows all implemented navigation and exact hero", async () => {
    mockApi();
    mount(<App />);
    await waitFor(() =>
      expect(
        screen.getByRole("heading", {
          name: "Қауіпсіз цифрлық орта — әр адамның құқығы",
        }),
      ).toBeVisible(),
    );
    expect(
      screen.getAllByRole("link", { name: "Мәтінді талдау" }).length,
    ).toBeGreaterThan(0);
  });
  it("honestly disables analysis without AI", async () => {
    mockApi(false);
    mount(<Analyzer />);
    expect(
      await screen.findByText("Жасанды интеллект қызметі әзірге қосылмаған."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Талдау" })).toBeDisabled();
  });
  it("requires input and consent before calling analysis", async () => {
    const fetch = mockApi();
    const user = userEvent.setup();
    mount(<Analyzer />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Талдау" })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "Талдау" }));
    expect(await screen.findByText("Мәтінді енгізіңіз.")).toBeVisible();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("keeps text on a failed analysis", async () => {
    const fetch = mockApi();
    const user = userEvent.setup();
    mount(<Analyzer />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Талдау" })).toBeEnabled(),
    );
    fetch.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            success: false,
            error: { message_kk: "Қызмет уақытша қолжетімсіз." },
          }),
          { status: 503 },
        ),
    );
    await user.type(
      screen.getByLabelText("Мәтінді енгізіңіз"),
      "Тексеру мәтіні",
    );
    await user.click(screen.getAllByRole("checkbox")[0]);
    await user.click(screen.getByRole("button", { name: "Талдау" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Қызмет уақытша қолжетімсіз.",
    );
    expect(screen.getByLabelText("Мәтінді енгізіңіз")).toHaveValue(
      "Тексеру мәтіні",
    );
  });
  it("renders safe text, categories and advisory risk labels", () => {
    mount(<Result result={result} />);
    expect(
      screen.getByRole("heading", { name: "Қорлау және кемсіту" }),
    ).toBeVisible();
    expect(screen.getByText("Орташа")).toBeVisible();
    expect(screen.getByText("ақымақ")).toBeVisible();
  });
  it("allows skipping sensitive questionnaire answers", async () => {
    const user = userEvent.setup();
    mount(<Assessment />);
    for (let i = 0; i < 7; i++)
      await user.click(screen.getByRole("button", { name: "Өткізіп жіберу" }));
    expect(screen.getByText(/жеке қорытынды жасалмады/)).toBeVisible();
  });
  it("chat sends, receives and clears using a focus-managed dialog", async () => {
    const fetch = mockApi();
    const user = userEvent.setup();
    mount(<Assistant />);
    await screen.findByRole("button", { name: "Жіберу" });
    fetch.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            success: true,
            data: {
              reply_kk: "Сізді тыңдауға дайынмын.",
              kind: "generated",
              urgent_help_recommended: false,
            },
          }),
        ),
    );
    await user.click(screen.getByRole("checkbox"));
    await user.type(
      screen.getByLabelText("Хабарламаңыз"),
      "Өзімді жалғыз сезінемін",
    );
    await user.click(screen.getByRole("button", { name: "Жіберу" }));
    expect(await screen.findByText("Сізді тыңдауға дайынмын.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Әңгімені тазарту" }));
    expect(screen.getByRole("dialog")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Растау" }));
    await waitFor(() =>
      expect(
        screen.queryByText("Сізді тыңдауға дайынмын."),
      ).not.toBeInTheDocument(),
    );
  });
});
