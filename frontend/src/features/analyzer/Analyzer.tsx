import { useLocale, t } from "../../i18n";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, ScanText, ShieldCheck } from "lucide-react";
import { api, useConfig } from "../../services/api";
import { saveRecord } from "../../services/history";
import { categories, resultSchema, type Analysis } from "../../types";
import {
  Crisis,
  Loading,
  Notice,
  PageHeading,
  RiskBadge,
} from "../../components/ui";
export function Result({ result }: { result: Analysis }) {
  useLocale();
  return (
    <section className="result panel" aria-label={t("Талдау нәтижесі")}>
      {result.urgent_help_recommended && <Crisis />}
      <div className="result-top">
        <span className="eyebrow">{t("ТАЛДАУ НӘТИЖЕСІ")}</span>
        <RiskBadge risk={result.risk_level} />
      </div>
      <h2>{categories[result.primary_category]}</h2>
      <p className="lead">{result.summary_kk}</p>
      {result.secondary_categories.length > 0 && (
        <p className="muted">
          {t("Қосымша белгілер:")}{" "}
          {result.secondary_categories.map((c) => categories[c]).join(", ")}
        </p>
      )}
      <p>{result.explanation_kk}</p>
      {result.flagged_segments.length > 0 && (
        <>
          <h3>{t("Назар аударуға болатын үзінділер")}</h3>
          {result.flagged_segments.map((s, i) => (
            <blockquote key={i}>
              <mark>{s.text}</mark>
              <p>{s.explanation_kk}</p>
            </blockquote>
          ))}
        </>
      )}
      {result.requires_additional_context && (
        <Notice>
          {t("Толық түсіну үшін қосымша контекст қажет.")}{" "}
          {result.context_questions_kk.join(" ")}
        </Notice>
      )}
      <h3>{t("Не істеуге болады?")}</h3>
      <ul className="check-list">
        {result.recommendations_kk.map((r, i) => (
          <li key={i}>
            <ShieldCheck size={18} />
            {r}
          </li>
        ))}
      </ul>
      <p className="fine-print">
        {t(
          "Бұл — ықтимал қарым-қатынас қаупін бағалайтын AI кеңесі. Кәсіби диагноз немесе құқықтық дәлел емес.",
        )}
      </p>
      <div className="actions">
        <Link className="button secondary" to="/assistant">
          {t("Қолдау алу")}
        </Link>
        <Link className="text-link" to="/help-centers">
          {t("Көмек қызметтері")}
        </Link>
      </div>
    </section>
  );
}
export default function Analyzer() {
  useLocale();
  const config = useConfig();
  const max = config.data?.max_input_chars ?? 5000;
  const schema = z.object({
    text: z
      .string()
      .trim()
      .min(1, t("Мәтінді енгізіңіз."))
      .max(max, `${t("Ең көбі")} ${max} ${t("таңба.")}`),
    context: z.string().max(1000, t("Ең көбі 1000 таңба.")),
    repetition: z.enum(["unknown", "once", "repeated"]),
    consent: z
      .boolean()
      .refine(Boolean, t("Ақпаратты жіберуге келісім қажет.")),
  });
  type Fields = z.infer<typeof schema>;
  const form = useForm<Fields>({
    resolver: zodResolver(schema),
    defaultValues: {
      text: "",
      context: "",
      repetition: "unknown",
      consent: false,
    },
  });
  const [result, setResult] = useState<Analysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [excerpt, setExcerpt] = useState("");
  const [saveConsent, setSaveConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const query = useQueryClient();
  useEffect(() => () => abort.current?.abort(), []);
  async function submit(data: Fields) {
    abort.current = new AbortController();
    setBusy(true);
    setError("");
    setResult(null);
    setSaved(false);
    setSaveConsent(false);
    setExcerpt("");
    try {
      setResult(
        resultSchema.parse(await api("/analysis", data, abort.current.signal)),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Талдау орындалмады."));
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!result) return;
    setSaving(true);
    try {
      await saveRecord({
        id: crypto.randomUUID(),
        schema_version: 1,
        created_at: new Date().toISOString(),
        excerpt,
        result: {
          ...result,
          flagged_segments: excerpt
            ? result.flagged_segments.filter((s) => excerpt.includes(s.text))
            : [],
        },
      });
      await query.invalidateQueries({ queryKey: ["history"] });
      setSaved(true);
    } catch {
      setError(
        t(
          "Браузерге сақтау мүмкін болмады. Құрылғы жадын және рұқсаттарды тексеріңіз.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow={t("МӘТІННІҢ АСТАРЫН ТҮСІНУ")}
        title={t("Мәтінді талдау")}
        description={t(
          "Мазалаған хабарламаны тексеріп, ықтимал қауіп белгілері мен әрекет ету жолдарын біліңіз.",
        )}
      />
      <div className="two-column">
        <div>
          <form
            className="panel"
            onSubmit={form.handleSubmit(submit)}
            noValidate
          >
            <div className="panel-title">
              <ScanText />
              <h2>{t("Хабарламаны тексеру")}</h2>
            </div>
            <label htmlFor="analysis-text">{t("Мәтінді енгізіңіз")}</label>
            <textarea
              id="analysis-text"
              rows={8}
              maxLength={max}
              placeholder={t("Тексергіңіз келетін хабарламаны осында жазыңыз…")}
              {...form.register("text")}
              aria-invalid={!!form.formState.errors.text}
              aria-describedby="text-hint"
            />
            <div id="text-hint" className="field-meta">
              <span>{t("Қазақша, орысша, ағылшынша немесе аралас мәтін")}</span>
              <span>
                {form.watch("text").length} / {max}
              </span>
            </div>
            {form.formState.errors.text && (
              <p className="field-error">
                {form.formState.errors.text.message}
              </p>
            )}
            <label htmlFor="context">
              {t("Қосымша жағдай")}
              <span className="muted">{t("(міндетті емес)")}</span>
            </label>
            <textarea
              id="context"
              rows={2}
              maxLength={1000}
              placeholder={t("Жеке мәліметсіз қысқаша түсіндіріңіз")}
              {...form.register("context")}
            />
            <label htmlFor="repetition">
              {t("Мұндай хабарлама қаншалықты жиі келеді?")}
            </label>
            <select id="repetition" {...form.register("repetition")}>
              <option value="unknown">{t("Белгісіз / айтқым келмейді")}</option>
              <option value="once">{t("Бір рет болды")}</option>
              <option value="repeated">{t("Қайталанып жүр")}</option>
            </select>
            <label className="checkbox">
              <input type="checkbox" {...form.register("consent")} />
              <span>
                {t(
                  "Мәтінді талдау үшін енгізілген ақпарат сыртқы жасанды интеллект қызметіне жіберіледі. Жеке және құпия мәліметтерді енгізбеуіңізді ұсынамыз. Жіберуге келісемін.",
                )}
              </span>
            </label>
            {form.formState.errors.consent && (
              <p className="field-error">
                {form.formState.errors.consent.message}
              </p>
            )}
            {config.isPending ? (
              <Loading />
            ) : config.isError ? (
              <Notice tone="error">
                {config.error.message}
                <button
                  type="button"
                  className="text-link"
                  onClick={() => config.refetch()}
                >
                  {t("Қайта тексеру")}
                </button>
              </Notice>
            ) : (
              !config.data.ai_enabled && (
                <Notice>
                  {t("Жасанды интеллект қызметі әзірге қосылмаған.")}
                </Notice>
              )
            )}
            {error && <Notice tone="error">{error}</Notice>}
            <div className="actions">
              {busy ? (
                <>
                  <div className="scanning" role="status">
                    {t("Мәтін талданып жатыр…")}
                  </div>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => abort.current?.abort()}
                  >
                    {t("Тоқтату")}
                  </button>
                </>
              ) : (
                <button
                  className="button primary"
                  disabled={!config.data?.ai_enabled}
                >
                  <ScanText size={18} />
                  {t("Талдау")}
                </button>
              )}
              <button
                type="button"
                className="button text"
                disabled={busy}
                onClick={() => {
                  form.reset();
                  setResult(null);
                  setError("");
                }}
              >
                {t("Тазарту")}
              </button>
            </div>
          </form>
          {result && (
            <>
              <Result result={result} />
              <section className="panel save-panel">
                <h3>{t("Нәтижені өз браузеріңізде сақтау")}</h3>
                <p>
                  {t(
                    "Сақталмаған нәтижелер тұрақты статистикаға кірмейді. Сақталған қорытындыда сезімтал мәлімет болуы мүмкін. Ортақ құрылғыда басқа адам оны көре алады.",
                  )}
                </p>
                <label htmlFor="excerpt">
                  {t("Сақтауға рұқсат еткен үзінді")}{" "}
                  <span className="muted">{t("(міндетті емес)")}</span>
                </label>
                <textarea
                  id="excerpt"
                  maxLength={500}
                  rows={2}
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  placeholder={t("Бастапқы мәтін әдепкіде сақталмайды")}
                />
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={saveConsent}
                    onChange={(e) => setSaveConsent(e.target.checked)}
                  />
                  {t("Талдау қорытындысын осы құрылғыда сақтауға келісемін.")}
                </label>
                <div className="actions">
                  <button
                    className="button primary"
                    disabled={!saveConsent || saved || saving}
                    onClick={save}
                  >
                    {saved
                      ? t("Сақталды")
                      : saving
                        ? t("Сақталуда…")
                        : t("Тарихқа сақтау")}
                  </button>
                  <button
                    className="button secondary"
                    onClick={() => {
                      form.reset();
                      setResult(null);
                      setError("");
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    {t("Жаңа талдау")}
                  </button>
                  {saved && <Link to="/history">{t("Тарихты ашу")}</Link>}
                </div>
              </section>
            </>
          )}
        </div>
        <aside className="context-column">
          <div className="panel guidance">
            <LockKeyhole />
            <h3>{t("Алдымен құпиялылық")}</h3>
            <p>
              {t(
                "Аты-жөнді, телефон нөмірін, мекенжайды және құпиясөздерді алып тастаңыз.",
              )}
            </p>
            <Link to="/privacy">{t("Деректер қалай өңделеді?")}</Link>
          </div>
          <div className="panel">
            <h3>{t("Контекст маңызды")}</h3>
            <p>
              {t(
                "Бір реттік ауыр сөз бен қайталанатын кибербуллинг бірдей емес. AI қателесуі мүмкін; нәтижені жағдаймен бірге қарастырыңыз.",
              )}
            </p>
            <Link to="/resources">{t("Цифрлық қауіпсіздік туралы оқу")}</Link>
          </div>
          <Crisis compact />
        </aside>
      </div>
    </>
  );
}
