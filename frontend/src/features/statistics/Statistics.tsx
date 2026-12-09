import { useLocale, t } from "../../i18n";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  LineChart,
  Line,
} from "recharts";
import { useReducedMotion } from "motion/react";
import { categories, risks } from "../../types";
import { statistics } from "../../services/history";
import { useState } from "react";
import { useHistory } from "../../services/useHistory";
import {
  HistoryControls,
  selectSource,
  type RecordSource,
} from "../history/HistoryControls";
import { RecentRecords } from "../history/RecentAnalyses";
import { Empty, Loading, Notice, PageHeading } from "../../components/ui";
export default function Statistics() {
  useLocale();
  const history = useHistory();
  const reduced = useReducedMotion();
  const [source, setSource] = useState<RecordSource>("all");
  const records = history.data?.records ?? [];
  const selected = selectSource(records, source);
  const data = statistics(selected);
  const byCategory = data.categories.map(([key, count]) => ({
    name: categories[key as keyof typeof categories],
    count,
  }));
  const byRisk = data.risks.map(([key, count]) => ({
    name: risks[key as keyof typeof risks],
    count,
  }));
  return (
    <>
      <PageHeading
        eyebrow={t("ЖЕКЕ ЖЕРГІЛІКТІ ДЕРЕКТЕР")}
        title={t("Статистика")}
        description={t(
          "Осы браузердегі жазбалардың статистикасы. Жеке талдаулар мен демо мысалдарды бөлек көруге болады. Бұл қоғамның немесе платформа қолданушыларының статистикасы емес.",
        )}
      />
      {!history.isPending && !history.isError && (
        <HistoryControls
          records={records}
          source={source}
          onSource={setSource}
        />
      )}
      {!!history.data?.corrupted && (
        <Notice tone="error">
          {t(
            "Кейбір жазбалардың пішімі бұзылған. Олар статистикаға қосылмайды.",
          )}
        </Notice>
      )}
      {history.isPending ? (
        <Loading />
      ) : history.isError ? (
        <Notice tone="error">
          {t("Статистиканы жүктеу мүмкін болмады.")}{" "}
          <button className="text-link" onClick={() => history.refetch()}>
            {t("Қайта көру")}
          </button>
        </Notice>
      ) : !data.total ? (
        records.length ? (
          <Notice>
            {t(
              "Бұл көріністе жазбалар жоқ. Басқа көріністі таңдаңыз немесе өз талдауыңызды сақтаңыз.",
            )}
          </Notice>
        ) : (
          <Empty />
        )
      ) : (
        <>
          <div className="stats-summary">
            <div className="panel">
              <span>{t("Көрсетілген жазбалар")}</span>
              <strong data-testid="statistics-total">{data.total}</strong>
              <span>
                {t("Менің талдауларым:")}{" "}
                <b data-testid="statistics-personal">{data.personal}</b> ·{" "}
                {t("Демо:")} <b>{data.demo}</b>
              </span>
            </div>
            <div className="panel">
              <span>{t("Кездескен санат")}</span>
              <strong>{data.categories.length}</strong>
            </div>
            <div className="panel">
              <span>{t("Талдау сақталған күн")}</span>
              <strong>{data.days.length}</strong>
            </div>
          </div>
          <RecentRecords records={selected} />
          <div className="chart-grid">
            {[
              [t("Санаттар бойынша"), byCategory],
              [t("Қауіп деңгейі бойынша"), byRisk],
            ].map(([title, values]) => (
              <section className="panel" key={title as string}>
                <h2>{title as string}</h2>
                <div className="chart" aria-hidden="true">
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart
                      data={values as typeof byCategory}
                      margin={{ left: 0, right: 15, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" hide />
                      <YAxis allowDecimals={false} width={28} />
                      <Tooltip />
                      <Bar
                        dataKey="count"
                        name={t("Талдау саны")}
                        fill="#0284c7"
                        radius={[5, 5, 0, 0]}
                        isAnimationActive={!reduced}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <ul className="chart-summary">
                  {(values as typeof byCategory).map((v) => (
                    <li key={v.name}>
                      <span>{v.name}</span>
                      <strong>{v.count}</strong>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <section className="panel">
            <h2>{t("Күндер бойынша талдаулар")}</h2>
            <div className="chart" aria-hidden="true">
              <ResponsiveContainer width="100%" height={220}>
                <LineChart
                  data={data.days.map(([day, count]) => ({ day, count }))}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="day" />
                  <YAxis allowDecimals={false} width={28} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="count"
                    name={t("Талдау саны")}
                    stroke="#0284c7"
                    strokeWidth={3}
                    isAnimationActive={!reduced}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <details>
              <summary>{t("Кесте түрінде көру")}</summary>
              <table>
                <thead>
                  <tr>
                    <th>{t("Күн")}</th>
                    <th>{t("Талдау саны")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.days.map(([day, count]) => (
                    <tr key={day}>
                      <td>{day}</td>
                      <td>{count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>
        </>
      )}
    </>
  );
}
