import { useSyncExternalStore } from "react";
import ru from "./ru.json";

export type Locale = "kk" | "ru";
const listeners = new Set<() => void>();
const dictionary: Record<string, string> = ru;
let locale: Locale = "kk";
try {
  locale = localStorage.getItem("safespace.locale") === "ru" ? "ru" : "kk";
} catch {
  /* Storage may be disabled; language still works for this session. */
}
if (typeof document !== "undefined") document.documentElement.lang = locale;
export const getLocale = () => locale;
export function setLocale(next: Locale) {
  locale = next;
  document.documentElement.lang = next;
  try {
    localStorage.setItem("safespace.locale", next);
  } catch {
    /* Session-only choice. */
  }
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function useLocale() {
  return useSyncExternalStore(subscribe, getLocale, () => "kk" as Locale);
}
export function t(source: string): string {
  if (locale === "kk") return source;
  const key = source.replace(/\s+/g, " ").trim();
  const translated = dictionary[key];
  return translated === undefined
    ? source
    : `${source.match(/^\s*/)?.[0] ?? ""}${translated}${source.match(/\s*$/)?.[0] ?? ""}`;
}

// Read-only application catalogs stay reactive without duplicating category IDs.
// Never use this for user text, AI output or saved analyses.
const proxies = new WeakMap<object, object>();
export function localizedData<T extends object>(source: T): T {
  const cached = proxies.get(source);
  if (cached) return cached as T;
  const proxy = new Proxy(source, {
    get(target, key, receiver) {
      const value = Reflect.get(target, key, receiver);
      if (typeof value === "string") return t(value);
      if (value && typeof value === "object") return localizedData(value);
      return value;
    },
  });
  proxies.set(source, proxy);
  return proxy;
}
