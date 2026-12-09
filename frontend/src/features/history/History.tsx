import { useLocale, t } from "../../i18n";
import { useState } from "react";
import { useLocation } from "react-router-dom";
import { useHistory } from "../../services/useHistory";
import { displayRecord } from "../../services/demo";
import {
  HistoryControls,
  selectSource,
  type RecordSource,
} from "./HistoryControls";
import { useQueryClient } from "@tanstack/react-query";
import { clearRecords, deleteRecord } from "../../services/history";
import { dateKK } from "../../services/api";
import { categories, risks } from "../../types";
import {
  Confirm,
  Empty,
  Loading,
  Notice,
  PageHeading,
  RiskBadge,
} from "../../components/ui";
import { Result } from "../analyzer/Analyzer";
export default function History() {
  useLocale();
  const history = useHistory();
  const cache = useQueryClient();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [risk, setRisk] = useState("");
  const [sort, setSort] = useState("new");
  const location = useLocation();
  const [selected, setSelected] = useState<string | null>(
    location.state?.recordId ?? null,
  );
  const [source, setSource] = useState<RecordSource>("all");
  const records = (history.data?.records ?? []).map(displayRecord);
  const filtered = selectSource(records, source)
    .filter(
      (r) =>
        (!category || r.result.primary_category === category) &&
        (!risk || r.result.risk_level === risk) &&
        (r.excerpt + " " + r.result.summary_kk)
          .toLocaleLowerCase("kk-KZ")
          .includes(search.toLocaleLowerCase("kk-KZ")),
    )
    .sort((a, b) =>
      sort === "new"
        ? Date.parse(b.created_at) - Date.parse(a.created_at)
        : Date.parse(a.created_at) - Date.parse(b.created_at),
    );
  return (
    <>
      <PageHeading
        eyebrow={t("ОСЫ БРАУЗЕРДЕ ҒАНА")}
        title={t("Талдау тарихы")}
        description={t(
          "Мұнда сақталған талдаулар мен бөлек белгіленген демонстрациялық мысалдар көрсетіледі. Ортақ құрылғыда оларды басқа адам көре алады.",
        )}
      />
      {history.isPending ? (
        <Loading />
      ) : history.isError ? (
        <Notice tone="error">
          {t("Жергілікті тарихты оқу мүмкін болмады.")}
          <button className="text-link" onClick={() => history.refetch()}>
            {t("Қайта көру")}
          </button>
        </Notice>
      ) : (
        <>
          <HistoryControls
            records={records}
            source={source}
            onSource={setSource}
          />
          {!!history.data.corrupted && (
            <Notice tone="error">
              {t(
                "Кейбір жазбалардың пішімі бұзылған. Олар көрсетілмеді; барлық тарихты тазарту арқылы жоюға болады.",
              )}
            </Notice>
          )}
          <div className="history-toolbar">
            <label>
              {t("Іздеу")}
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("Үзінді немесе қорытынды")}
              />
            </label>
            <label>
              {t("Санат")}
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">{t("Барлық санат")}</option>
                {Object.entries(categories).map(([k, v]) => (
                  <option value={k} key={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Қауіп деңгейі")}
              <select value={risk} onChange={(e) => setRisk(e.target.value)}>
                <option value="">{t("Барлық деңгей")}</option>
                {Object.entries(risks).map(([k, v]) => (
                  <option value={k} key={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Реті")}
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="new">{t("Алдымен жаңасы")}</option>
                <option value="old">{t("Алдымен ескісі")}</option>
              </select>
            </label>
          </div>
          <div className="section-title">
            <span>
              {filtered.length} {t("жазба")}
            </span>
            <Confirm
              label={t("Барлығын өшіру")}
              title={t("Барлық тарихты өшіру керек пе?")}
              description={t(
                "Сақталған нәтижелер жойылып, статистика тазарады және автоматты сақтау өшеді. Демо жазбалар өздігінен қайтып келмейді. Жоюды қайтару мүмкін емес.",
              )}
              danger
              onConfirm={async () => {
                await clearRecords();
                setSelected(null);
                await cache.invalidateQueries({ queryKey: ["history"] });
              }}
            />
          </div>
          {records.length === 0 ? (
            <Empty />
          ) : filtered.length === 0 ? (
            <Notice>{t("Іздеу шарттарына сай жазба табылмады.")}</Notice>
          ) : (
            filtered.map((r) => (
              <section className="panel history-record" key={r.id}>
                <div className="result-top">
                  <time dateTime={r.created_at}>{dateKK(r.created_at)}</time>
                  <RiskBadge risk={r.result.risk_level} />
                </div>
                <span className="record-source">
                  {r.source === "demo"
                    ? t("ДЕМО • AI талдауы емес")
                    : t("Менің талдауым")}
                </span>
                <h2>{categories[r.result.primary_category]}</h2>
                <p>{r.excerpt || t("Бастапқы мәтін сақталмаған.")}</p>
                <div className="actions">
                  <button
                    className="button secondary"
                    aria-expanded={selected === r.id}
                    onClick={() => setSelected(selected === r.id ? null : r.id)}
                  >
                    {selected === r.id ? t("Жабу") : t("Нәтижені ашу")}
                  </button>
                  <Confirm
                    label={t("Жазбаны өшіру")}
                    title={t("Жазбаны өшіру керек пе?")}
                    description={t(
                      "Жазба осы браузерден жойылады және статистика жаңарады.",
                    )}
                    danger
                    onConfirm={async () => {
                      await deleteRecord(r.id);
                      await cache.invalidateQueries({ queryKey: ["history"] });
                    }}
                  />
                </div>
                {selected === r.id && (
                  <Result result={r.result} demo={r.source === "demo"} />
                )}
              </section>
            ))
          )}
        </>
      )}
    </>
  );
}
