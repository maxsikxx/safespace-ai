import { localizedData, useLocale, t, getLocale } from "../../i18n";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, MessageCircleHeart, Plus, Send, Square } from "lucide-react";
import { api, ApiError, useConfig } from "../../services/api";
import { localSupport } from "./fallback";
import { conversationWindow } from "./context";
import type { ChatMessage } from "../../types";
import {
  Confirm,
  Crisis,
  Logo,
  Notice,
  PageHeading,
  copyText,
} from "../../components/ui";
const greeting =
  "Сәлем! Мен SafeSpace AI психологиялық көмекшісімін. Мен сізді тыңдауға, түсінуге және қолдауға дайынмын. Егер сізді бір нәрсе мазаласа, өз ойыңызбен және сезімдеріңізбен бөлісе аласыз. Қандай жағдай болды?";
const starters = localizedData([
  "Мені әлеуметтік желіде қорлап жатыр",
  "Өзімді жалғыз сезінемін",
  "Мазасыздықты қалай жеңуге болады?",
  "Кибербуллингке тап болдым",
  "Көмек сұрауға қорқамын",
]);
export default function Assistant() {
  useLocale();
  const config = useConfig();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState<ChatMessage[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [urgent, setUrgent] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const generation = useRef(0);
  const localUntil = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
      abort.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (nearBottom.current && scroller.current)
      scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages, busy]);
  function clear() {
    generation.current++;
    abort.current?.abort();
    setMessages([]);
    setDraft("");
    setFailed(null);
    setError("");
    setUrgent(false);
    setConsent(false);
    setBusy(false);
  }
  async function send(retry?: ChatMessage[]) {
    if (busy || !consent) return;
    const pending = retry ?? [
      ...messages,
      { role: "user" as const, content: draft.trim() },
    ];
    if (!pending.at(-1)?.content) return;
    const id = ++generation.current;
    const requestLocale = getLocale();
    setMessages(pending);
    setDraft("");
    setFailed(null);
    setError("");
    setBusy(true);
    abort.current = new AbortController();
    try {
      const answer =
        Date.now() < localUntil.current
          ? localSupport(requestLocale, pending)
          : await api<{
              reply_kk: string;
              kind: string;
              urgent_help_recommended: boolean;
            }>(
              "/chat",
              {
                messages: conversationWindow(
                  pending,
                  config.data?.max_chat_messages,
                ),
                consent: true,
              },
              abort.current.signal,
            );
      if (id !== generation.current) return;
      setMessages([
        ...pending,
        { role: "assistant", content: answer.reply_kk, kind: answer.kind },
      ]);
      setUrgent(answer.urgent_help_recommended);
    } catch (e) {
      if (id !== generation.current) return;
      if (
        !abort.current?.signal.aborted &&
        e instanceof ApiError &&
        (e.code.startsWith("AI_") ||
          e.code.startsWith("NETWORK_") ||
          e.code === "RATE_LIMIT" ||
          e.status >= 500)
      ) {
        if (e.code === "RATE_LIMIT") localUntil.current = Date.now() + 60000;
        const answer = localSupport(requestLocale, pending);
        setMessages([
          ...pending,
          { role: "assistant", content: answer.reply_kk, kind: answer.kind },
        ]);
        setUrgent(answer.urgent_help_recommended);
        return;
      }
      setError(e instanceof Error ? e.message : t("Хабарлама жіберілмеді."));
      setFailed(pending);
    } finally {
      if (id === generation.current) setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow={t("ТЫҢДАУДАН БАСТАЛАТЫН ҚОЛДАУ")}
        title={t("AI психологиялық көмекші")}
        description={t(
          "Ойыңызды бөлісуге болатын кеңістік. Көмекші — жасанды интеллект, кәсіби психолог немесе шұғыл қызмет емес.",
        )}
      />
      {urgent && <Crisis />}
      <div className="two-column chat-layout">
        <section className="panel chat-panel">
          <header className="chat-header">
            <Logo compact />
            <div>
              <h2>SafeSpace AI</h2>
              <span>{t("Эмоциялық қолдау және цифрлық қауіпсіздік")}</span>
            </div>
            <Confirm
              label={t("Жаңа әңгіме")}
              title={t("Жаңа әңгіме бастау керек пе?")}
              description={t(
                "Осы әңгіме жойылады. Хабарламалар серверде сақталмайды.",
              )}
              onConfirm={clear}
            />
          </header>
          <div
            className="messages"
            ref={scroller}
            onScroll={() => {
              const el = scroller.current;
              if (el)
                nearBottom.current =
                  el.scrollHeight - el.scrollTop - el.clientHeight < 100;
            }}
            role="log"
            aria-label={t("Әңгіме хабарламалары")}
            aria-live="polite"
          >
            <article className="message assistant">
              <small>{t("Алдын ала дайындалған сәлемдесу")}</small>
              <p>{t(greeting)}</p>
            </article>
            {messages.map((m, i) => (
              <article className={"message " + m.role} key={i}>
                <small>
                  {m.role === "user"
                    ? t("Сіз")
                    : m.kind === "generated"
                      ? "SafeSpace AI"
                      : m.kind === "static_fallback"
                        ? t("Дайын қолдау • AI жауабы емес")
                        : t("Дайын қолдау ақпараты")}
                </small>
                <p>{m.content}</p>
                {m.role === "assistant" && (
                  <button
                    className="copy-button"
                    aria-label={t("Жауапты көшіру")}
                    onClick={async () => {
                      try {
                        await copyText(m.content);
                        setCopied(true);
                      } catch {
                        setError(
                          t(
                            "Көшіруге рұқсат берілмеді. Мәтінді қолмен таңдаңыз.",
                          ),
                        );
                      }
                    }}
                  >
                    <Copy size={15} />
                    {t("Көшіру")}
                  </button>
                )}
              </article>
            ))}
            {busy && (
              <div className="typing" role="status">
                <span />
                <span />
                <span />
                <span className="sr-only">
                  {t("Көмекші жауап дайындап жатыр")}
                </span>
              </div>
            )}
          </div>
          {!messages.length && (
            <div className="starters">
              {starters.map((s) => (
                <button key={s} onClick={() => setDraft(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          <div className="composer">
            {config.isError && (
              <Notice tone="error">{config.error.message}</Notice>
            )}
            {config.data && !config.data.ai_enabled && (
              <Notice>
                {t(
                  "Жасанды интеллект қызметі әзірге қосылмаған. Шұғыл қауіпсіздік ақпараты мен көмек қызметтері қолжетімді.",
                )}
              </Notice>
            )}
            {error && (
              <Notice tone="error">
                {error}
                {failed && (
                  <button className="text-link" onClick={() => send(failed)}>
                    {t("Қайта жіберу")}
                  </button>
                )}
              </Notice>
            )}
            {copied && (
              <p role="status" className="fine-print">
                {t("Жауап көшірілді.")}
              </p>
            )}
            <label className="checkbox">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              <span>
                {t(
                  "Хабарламаларым мен осы әңгіме контекстін сыртқы AI қызметіне жіберуге келісемін. Жеке мәлімет қоспаймын.",
                )}
              </span>
            </label>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <label className="sr-only" htmlFor="chat-message">
                {t("Хабарламаңыз")}
              </label>
              <textarea
                id="chat-message"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={5000}
                rows={2}
                placeholder={t("Ойыңызды осында жазыңыз…")}
                disabled={busy || !!failed}
              />
              {busy ? (
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => abort.current?.abort()}
                >
                  <Square size={18} />
                  {t("Тоқтату")}
                </button>
              ) : (
                <button
                  className="button primary"
                  disabled={!consent || !draft.trim() || !!failed}
                >
                  <Send size={18} />
                  {t("Жіберу")}
                </button>
              )}
            </form>
            {messages.length > 15 && (
              <p className="fine-print">
                {t(
                  "Ұзақ әңгімеде көмекші бастапқы және соңғы хабарламаларды ескереді. Бұрынғы маңызды мәліметті еске сала аласыз.",
                )}
              </p>
            )}
            {failed && (
              <button
                className="text-link"
                onClick={() => {
                  setDraft(failed.at(-1)?.content ?? "");
                  setMessages(failed.slice(0, -1));
                  setFailed(null);
                  setError("");
                }}
              >
                {t("Хабарламаны өңдеу")}
              </button>
            )}
            <div className="chat-controls">
              <span>{t("Әңгіме осы бетте ғана сақталады.")}</span>
              <Confirm
                label={t("Әңгімені тазарту")}
                title={t("Әңгімені тазарту керек пе?")}
                description={t(
                  "Бұл әрекет осы беттегі барлық хабарламаны жояды.",
                )}
                onConfirm={clear}
              />
            </div>
          </div>
        </section>
        <aside className="context-column">
          <div className="panel guidance">
            <MessageCircleHeart />
            <h3>{t("Өз ырғағыңызбен")}</h3>
            <p>
              {t(
                "Сезіміңізді мінсіз жеткізу міндетті емес. Қалағаныңызбен ғана бөлісіңіз.",
              )}
            </p>
            <ul className="plain-list">
              <li>{t("Не болғанын қысқаша айтыңыз.")}</li>
              <li>{t("Оның сізге қалай әсер еткенін сипаттаңыз.")}</li>
              <li>{t("Қандай қолдау керек екенін ойластырыңыз.")}</li>
            </ul>
          </div>
          <Crisis compact />
          <Link className="panel inline-link" to="/assessment">
            <Plus size={20} />
            {t("Эмоциялық жағдайға назар аудару")}
          </Link>
        </aside>
      </div>
    </>
  );
}
