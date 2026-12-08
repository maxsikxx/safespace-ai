import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { HandHeart } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../services/api";
import {
  Crisis,
  Loading,
  Notice,
  PageHeading,
  copyText,
} from "../../components/ui";
const categoryNames = {
  psychologist: "Психолог көмегі",
  social: "Әлеуметтік қызметкер кеңесі",
  cyberbullying: "Кибербуллинг бойынша кеңес",
  safety: "Қауіпсіздік бойынша көмек",
  other: "Басқа мәселе",
};
const states: Record<string, string> = {
  pending: "Жеткізілуі тексерілуде",
  delivered: "Ұйымға жеткізілді",
  accepted: "Ұйым қабылдады",
  failed: "Жеткізу расталмады",
  closed: "Ұйым өтінішті жапты",
};
const schema = z.object({
  category: z.enum([
    "psychologist",
    "social",
    "cyberbullying",
    "safety",
    "other",
  ]),
  description: z
    .string()
    .trim()
    .min(10, "Жағдайды кемінде 10 таңбамен сипаттаңыз.")
    .max(3000),
  requested_help: z
    .string()
    .trim()
    .min(2, "Қандай көмек қажет екенін жазыңыз.")
    .max(300),
});
type Fields = z.infer<typeof schema>;
export default function Assistance() {
  const status = useQuery({
    queryKey: ["assistance"],
    queryFn: () =>
      api<{
        enabled: boolean;
        organization_kk: string | null;
        privacy_url: string | null;
        message_kk: string;
      }>("/assistance/status"),
  });
  const form = useForm<Fields>({
    resolver: zodResolver(schema),
    defaultValues: {
      category: "psychologist",
      description: "",
      requested_help: "",
    },
  });
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{
    token: string;
    status: string;
  } | null>(null);
  const [token, setToken] = useState("");
  const [lookup, setLookup] = useState("");
  const requestKey = useRef("");
  const lastPayload = useRef("");
  async function act(data: Fields) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (!status.data?.enabled) {
        await copyText(
          `Көмек түрі: ${categoryNames[data.category]}\nЖағдай: ${data.description}\nҚажетті қолдау: ${data.requested_help}`,
        );
        setMessage("Мәтін көшірілді. Өтініш ешбір ұйымға жіберілген жоқ.");
      } else {
        if (!consent) {
          setError("Ұйымға жіберуге келісім қажет.");
          return;
        }
        const payload = JSON.stringify(data);
        if (payload !== lastPayload.current) {
          requestKey.current = crypto.randomUUID().replaceAll("-", "");
          lastPayload.current = payload;
        }
        const value = await api<{ token: string; status: string }>(
          "/assistance/requests",
          { ...data, consent: true, idempotency_key: requestKey.current },
        );
        setReceipt(value);
        setToken(value.token);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Әрекет орындалмады.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="КӨМЕК СҰРАУ — МАҢЫЗДЫ ҚАДАМ"
        title="Анонимді көмек сұрау"
        description="Жағдайыңызды жеке мәліметтерсіз сипаттап, көмекке жүгінуге дайындалыңыз. Толық анонимдікке кепілдік берілмейді."
      />
      <div className="two-column">
        <section className="panel">
          <div className="panel-title">
            <HandHeart />
            <h2>Қолдау сұрауын дайындау</h2>
          </div>
          {status.isPending ? (
            <Loading />
          ) : status.isError ? (
            <Notice tone="error">
              {status.error.message}
              <button className="text-link" onClick={() => status.refetch()}>
                Қайта тексеру
              </button>
            </Notice>
          ) : (
            <Notice>{status.data.message_kk}</Notice>
          )}
          <form noValidate onSubmit={form.handleSubmit(act)}>
            <label htmlFor="issue-category">Мәселе санаты</label>
            <select id="issue-category" {...form.register("category")}>
              {Object.entries(categoryNames).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <label htmlFor="situation">Жағдайдың қысқаша сипаттамасы</label>
            <textarea
              id="situation"
              rows={7}
              maxLength={3000}
              placeholder="Не болғанын жеке мәліметсіз сипаттаңыз…"
              {...form.register("description")}
            />
            {form.formState.errors.description && (
              <p className="field-error">
                {form.formState.errors.description.message}
              </p>
            )}
            <label htmlFor="requested-help">Қандай көмек қажет?</label>
            <input
              id="requested-help"
              maxLength={300}
              placeholder="Мысалы, келесі қадамды таңдауға кеңес"
              {...form.register("requested_help")}
            />
            {form.formState.errors.requested_help && (
              <p className="field-error">
                {form.formState.errors.requested_help.message}
              </p>
            )}
            {status.data?.enabled && (
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <span>
                  Өтініш мәтінін «{status.data.organization_kk}» ұйымына
                  жіберуге келісемін.{" "}
                  <a
                    href={status.data.privacy_url ?? "#"}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ұйымның құпиялылық шарттары
                  </a>
                </span>
              </label>
            )}
            <p className="fine-print">
              Аты-жөніңізді, ЖСН, мекенжайды немесе байланыс деректерін енгізу
              қажет емес. Жіберу қосылса, ұйым сипаттама мен қажетті көмек түрін
              алады.
            </p>
            {error && <Notice tone="error">{error}</Notice>}
            {message && <Notice tone="success">{message}</Notice>}
            <button
              className="button primary"
              disabled={
                busy || !status.data || (status.data.enabled && !consent)
              }
            >
              {busy
                ? "Орындалуда…"
                : status.data?.enabled
                  ? "Өтінішті жіберу"
                  : "Дайын мәтінді көшіру"}
            </button>
          </form>
          {receipt && (
            <div className="receipt">
              <h3>{states[receipt.status]}</h3>
              <p>
                Күйді тексеру кілтін қауіпсіз жерде сақтаңыз. Кілті бар адам
                өтініш күйін көре алады.
              </p>
              <code>{receipt.token}</code>
              {receipt.status === "failed" && (
                <Notice tone="error">
                  Жеткізу расталмады. Автоматты қайта жіберу орындалмайды. Шұғыл
                  жағдайда жауапты күтпеңіз.
                </Notice>
              )}
            </div>
          )}
          {status.data?.enabled && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setLookup("");
                setError("");
                try {
                  const data = await api<{ status: string }>(
                    "/assistance/requests/status",
                    { token },
                  );
                  setLookup(states[data.status]);
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Өтініш табылмады.",
                  );
                }
              }}
            >
              <h3>Өтініш күйін тексеру</h3>
              <label htmlFor="status-token">Құпия тексеру кілті</label>
              <input
                id="status-token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                autoComplete="off"
                maxLength={64}
              />
              <button
                className="button secondary"
                disabled={!/^[a-f0-9]{64}$/.test(token)}
              >
                Күйін тексеру
              </button>
              {lookup && <p role="status">{lookup}</p>}
            </form>
          )}
        </section>
        <aside className="context-column">
          <Crisis />
          <div className="panel">
            <h3>Қауіпсіз байланыс</h3>
            <p>
              Қиын жағдайды толық сипаттау міндетті емес. Қазір бөлісуге дайын
              мәліметтен бастаңыз.
            </p>
            <Link to="/help-centers">Тексерілген көмек қызметтері</Link>
          </div>
        </aside>
      </div>
    </>
  );
}
