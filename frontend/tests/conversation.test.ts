import { describe, expect, it } from "vitest";
import { conversationWindow } from "../src/features/assistant/context";
import { localSupport } from "../src/features/assistant/fallback";
import type { ChatMessage } from "../src/types";

describe("conversation budget", () => {
  it("retains opening and recent context without imposing a conversation limit", () => {
    const history: ChatMessage[] = Array.from({ length: 101 }, (_, i) => ({
      role: i % 2 ? "assistant" : "user",
      content: `message-${i}`,
    }));
    const result = conversationWindow(history);
    expect(result.length).toBeLessThanOrEqual(15);
    expect(result[0].content).toBe("message-0");
    expect(result.at(-1)?.content).toBe("message-100");
    expect(result.every((m, i) => !i || m.role !== result[i - 1].role)).toBe(
      true,
    );
    const huge = history
      .slice(0, 7)
      .map((m) => ({ ...m, content: "я".repeat(5000) }));
    expect(
      conversationWindow(huge).reduce((n, m) => n + m.content.length, 0),
    ).toBeLessThanOrEqual(12000);
    expect(conversationWindow(huge).at(-1)?.content.length).toBe(5000);
  });
  it("honors smaller configured input windows", () => {
    const history: ChatMessage[] = Array.from({ length: 31 }, (_, i) => ({
      role: i % 2 ? "assistant" : "user",
      content: `m${i}`,
    }));
    for (const limit of [1, 2, 3, 4, 9, 24]) {
      const result = conversationWindow(history, limit);
      expect(result.length).toBeLessThanOrEqual(limit);
      expect(result[0].role).toBe("user");
      expect(result.at(-1)?.content).toBe("m30");
    }
  });
});

describe("honest prepared conversation", () => {
  it("asks one question at a time and follows the answer", () => {
    const history: ChatMessage[] = [
      { role: "user", content: "Не хочу в школу, меня буллят" },
    ];
    const first = localSupport("ru", history);
    expect(first.kind).toBe("static_fallback");
    expect(first.reply_kk).toContain("Когда это началось?");
    history.push(
      { role: "assistant", content: first.reply_kk },
      { role: "user", content: "Две недели назад" },
    );
    const next = localSupport("ru", history);
    expect(next.reply_kk).toContain("Это одноклассники");
    expect(next.reply_kk).not.toContain("Когда это началось");
  });
  it("skips known facts, respects refusal, helps directly and prioritizes danger", () => {
    const history: ChatMessage[] = [
      { role: "user", content: "Одноклассники буллят уже месяц" },
    ];
    expect(localSupport("ru", history).reply_kk).toContain(
      "Что обычно происходит",
    );
    history.push(
      { role: "assistant", content: "Что обычно происходит?" },
      { role: "user", content: "Не хочу рассказывать" },
    );
    expect(localSupport("ru", history).reply_kk).not.toContain("?");
    history[2].content = "Что мне делать?";
    expect(localSupport("ru", history).reply_kk).toContain(
      "помочь остановить травлю",
    );
    history[2].content = "Меня бьют";
    expect(localSupport("ru", history).kind).toBe("static_crisis");
  });
  it("continues in Kazakh without repeating a question asked in Russian", () => {
    const history: ChatMessage[] = [
      { role: "user", content: "Мектепте мені қорлайды" },
    ];
    expect(localSupport("kk", history).reply_kk).toContain(
      "Бұл қашан басталды?",
    );
    history.push(
      { role: "assistant", content: "Когда это началось?" },
      { role: "user", content: "Білмеймін" },
    );
    expect(localSupport("kk", history).reply_kk).toContain(
      "Бұл сыныптастарыңыз",
    );
  });
});
