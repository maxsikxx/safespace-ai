import { t, localizedData, getLocale } from "../i18n";
import { useQuery } from "@tanstack/react-query";
import type { Config } from "../types";
export class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status = 0,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export async function api<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const timer = new AbortController();
  const timeout = setTimeout(
    () => timer.abort(),
    path === "/chat" ? 4900 : 180000,
  );
  const combined = signal
    ? AbortSignal.any([signal, timer.signal])
    : timer.signal;
  try {
    const response = await fetch("/api/v1" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Accept-Language": getLocale(),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body:
        body === undefined
          ? undefined
          : JSON.stringify(
              path === "/chat" || path === "/analysis"
                ? { ...(body as object), locale: getLocale() }
                : body,
            ),
      signal: combined,
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      throw new ApiError(
        result.error?.message ||
          t(result.error?.message_kk || "Сұрауды орындау мүмкін болмады."),
        result.error?.code || "HTTP_ERROR",
        response.status,
      );
    return (
      ["/resources", "/help-centers", "/assistance/status"].includes(path)
        ? localizedData(result.data)
        : result.data
    ) as T;
  } catch (error) {
    if (signal?.aborted) throw new Error(t("Сұрау тоқтатылды."));
    if (timer.signal.aborted)
      throw new ApiError(
        t("Жауап күту уақыты аяқталды. Қайта көріңіз."),
        "NETWORK_TIMEOUT",
      );
    if (error instanceof TypeError || error instanceof SyntaxError)
      throw new ApiError(
        t("Сервермен байланыс орнатылмады. Интернет қосылымын тексеріңіз."),
        "NETWORK_UNAVAILABLE",
      );
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
export function useConfig() {
  return useQuery({
    queryKey: ["config"],
    queryFn: ({ signal }) => api<Config>("/config/public", undefined, signal),
    staleTime: 60000,
  });
}
const monthsKK = localizedData([
  "қаңтар",
  "ақпан",
  "наурыз",
  "сәуір",
  "мамыр",
  "маусым",
  "шілде",
  "тамыз",
  "қыркүйек",
  "қазан",
  "қараша",
  "желтоқсан",
]);
export function dateKK(date: string, includeTime = true) {
  const parts = new Intl.DateTimeFormat("kk-KZ", {
    year: "numeric",
    month: "2-digit",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Qyzylorda",
  }).formatToParts(new Date(date));
  const part = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${part("day")} ${monthsKK[Number(part("month")) - 1]} ${part("year")}${includeTime ? `, ${part("hour")}:${part("minute")}` : ""}`;
}
