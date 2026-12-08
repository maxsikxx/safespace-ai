import { useLocale, t } from "../../i18n";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clearRecords,
  deleteRecord,
  loadRecords,
} from "../../services/history";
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
export function useHistory() {
  return useQuery({ queryKey: ["history"], queryFn: loadRecords });
}
export default function History() {
  useLocale();
  const history = useHistory();
  const cache = useQueryClient();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [risk, setRisk] = useState("");
  const [sort, setSort] = useState("new");
  const [selected, setSelected] = useState<string | null>(null);
  const records = history.data?.records ?? [];
  const filtered = records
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
        ? b.created_at.localeCompare(a.created_at)
        : a.created_at.localeCompare(b.created_at),
    );
  return (
    <>
      <PageHeading
        eyebrow={t("ОСЫ БРАУЗЕРДЕ ҒАНА")}
        title={t("Талдау тарихы")}
        description={t(
          "Мұнда өзіңіз сақтаған нәтижелер ғана көрінеді. Ортақ құрылғыда олар басқа адамға қолжетімді болуы мүмкін.",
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
              {filtered.length}
              {t("жазба")}
            </span>
            <Confirm
              label={t("Барлығын өшіру")}
              title={t("Барлық тарихты өшіру керек пе?")}
              description={t(
                "Сақталған нәтижелер жойылып, статистика тазарады. Бұл әрекетті қайтару мүмкін емес.",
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
                {selected === r.id && <Result result={r.result} />}
              </section>
            ))
          )}
        </>
      )}
    </>
  );
}
