import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, MessageCircleHeart, Plus, Send, Square } from "lucide-react";
import { api, useConfig } from "../../services/api";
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
const starters = [
  "Мені әлеуметтік желіде қорлап жатыр",
  "Өзімді жалғыз сезінемін",
  "Мазасыздықты қалай жеңуге болады?",
  "Кибербуллингке тап болдым",
  "Көмек сұрауға қорқамын",
];
export default function Assistant() {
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
    setMessages(pending);
    setDraft("");
    setFailed(null);
    setError("");
    setBusy(true);
    abort.current = new AbortController();
    try {
      const answer = await api<{
        reply_kk: string;
        kind: string;
        urgent_help_recommended: boolean;
      }>(
        "/chat",
        {
          messages: pending.map(({ role, content }) => ({ role, content })),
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
      setError(e instanceof Error ? e.message : "Хабарлама жіберілмеді.");
      setFailed(pending);
    } finally {
      if (id === generation.current) setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="ТЫҢДАУДАН БАСТАЛАТЫН ҚОЛДАУ"
        title="AI психологиялық көмекші"
        description="Ойыңызды бөлісуге болатын кеңістік. Көмекші — жасанды интеллект, кәсіби психолог немесе шұғыл қызмет емес."
      />
      {urgent && <Crisis />}
      <div className="two-column chat-layout">
        <section className="panel chat-panel">
          <header className="chat-header">
            <Logo compact />
            <div>
              <h2>SafeSpace AI</h2>
              <span>Эмоциялық қолдау және цифрлық қауіпсіздік</span>
            </div>
            <Confirm
              label="Жаңа әңгіме"
              title="Жаңа әңгіме бастау керек пе?"
              description="Осы әңгіме жойылады. Хабарламалар серверде сақталмайды."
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
            aria-label="Әңгіме хабарламалары"
            aria-live="polite"
          >
            <article className="message assistant">
              <small>Алдын ала дайындалған сәлемдесу</small>
              <p>{greeting}</p>
            </article>
            {messages.map((m, i) => (
              <article className={"message " + m.role} key={i}>
                <small>
                  {m.role === "user"
                    ? "Сіз"
                    : m.kind === "generated"
                      ? "SafeSpace AI"
                      : "Дайын қолдау ақпараты"}
                </small>
                <p>{m.content}</p>
                {m.role === "assistant" && (
                  <button
                    className="copy-button"
                    aria-label="Жауапты көшіру"
                    onClick={async () => {
                      try {
                        await copyText(m.content);
                        setCopied(true);
                      } catch {
                        setError(
                          "Көшіруге рұқсат берілмеді. Мәтінді қолмен таңдаңыз.",
                        );
                      }
                    }}
                  >
                    <Copy size={15} />
                    Көшіру
                  </button>
                )}
              </article>
            ))}
            {busy && (
              <div className="typing" role="status">
                <span />
                <span />
                <span />
                <span className="sr-only">Көмекші жауап дайындап жатыр</span>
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
                Жасанды интеллект қызметі әзірге қосылмаған. Шұғыл қауіпсіздік
                ақпараты мен көмек қызметтері қолжетімді.
              </Notice>
            )}
            {error && (
              <Notice tone="error">
                {error}
                {failed && (
                  <button className="text-link" onClick={() => send(failed)}>
                    Қайта жіберу
                  </button>
                )}
              </Notice>
            )}
            {copied && (
              <p role="status" className="fine-print">
                Жауап көшірілді.
              </p>
            )}
            <label className="checkbox">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              <span>
                Хабарламаларым мен осы әңгіме контекстін сыртқы AI қызметіне
                жіберуге келісемін. Жеке мәлімет қоспаймын.
              </span>
            </label>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <label className="sr-only" htmlFor="chat-message">
                Хабарламаңыз
              </label>
              <textarea
                id="chat-message"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={5000}
                rows={2}
                placeholder="Ойыңызды осында жазыңыз…"
                disabled={busy || !!failed}
              />
              {busy ? (
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => abort.current?.abort()}
                >
                  <Square size={18} />
                  Тоқтату
                </button>
              ) : (
                <button
                  className="button primary"
                  disabled={
                    !consent ||
                    !draft.trim() ||
                    !!failed ||
                    messages.length >= (config.data?.max_chat_messages ?? 24)
                  }
                >
                  <Send size={18} />
                  Жіберу
                </button>
              )}
            </form>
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
                Хабарламаны өңдеу
              </button>
            )}
            <div className="chat-controls">
              <span>Әңгіме осы бетте ғана сақталады.</span>
              <Confirm
                label="Әңгімені тазарту"
                title="Әңгімені тазарту керек пе?"
                description="Бұл әрекет осы беттегі барлық хабарламаны жояды."
                onConfirm={clear}
              />
            </div>
          </div>
        </section>
        <aside className="context-column">
          <div className="panel guidance">
            <MessageCircleHeart />
            <h3>Өз ырғағыңызбен</h3>
            <p>
              Сезіміңізді мінсіз жеткізу міндетті емес. Қалағаныңызбен ғана
              бөлісіңіз.
            </p>
            <ul className="plain-list">
              <li>Не болғанын қысқаша айтыңыз.</li>
              <li>Оның сізге қалай әсер еткенін сипаттаңыз.</li>
              <li>Қандай қолдау керек екенін ойластырыңыз.</li>
            </ul>
          </div>
          <Crisis compact />
          <Link className="panel inline-link" to="/assessment">
            <Plus size={20} />
            Эмоциялық жағдайға назар аудару
          </Link>
        </aside>
      </div>
    </>
  );
}
