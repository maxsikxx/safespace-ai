import type { ChatMessage } from "../../types";

export function conversationWindow(
  history: ChatMessage[],
  configuredLimit = 15,
) {
  const limit = Math.max(
    1,
    Math.min(15, configuredLimit % 2 ? configuredLimit : configuredLimit - 1),
  );
  const values = history.map(({ role, content }) => ({ role, content }));
  const reserveOpening = limit >= 3 && values.length > limit;
  const recentLimit = reserveOpening ? limit - 2 : limit;
  const charLimit = reserveOpening ? 10800 : 12000;
  let start = 0;
  while (
    values.length - start > recentLimit ||
    values.slice(start).reduce((n, m) => n + m.content.length, 0) > charLimit
  ) {
    if (start + 2 >= values.length) break;
    start += 2;
  }
  const recent = values.slice(start);
  if (start >= 2 && recent.length + 2 <= limit) {
    const opening = values
      .slice(0, 2)
      .map((m) => ({ ...m, content: m.content.slice(0, 600) }));
    if (
      [...opening, ...recent].reduce((n, m) => n + m.content.length, 0) <= 12000
    )
      return [...opening, ...recent];
  }
  return recent;
}
