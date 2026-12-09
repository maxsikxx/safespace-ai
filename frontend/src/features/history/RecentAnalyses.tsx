import { Link } from "react-router-dom";
import { useLocale, t } from "../../i18n";
import { useHistory } from "../../services/useHistory";
import { displayRecord } from "../../services/demo";
import { dateKK } from "../../services/api";
import { categories, type SavedRecord } from "../../types";
import { Loading, Notice, RiskBadge } from "../../components/ui";

export function RecentRecords({ records }: { records: SavedRecord[] }) {
  useLocale();
  return (
    <section className="section recent-analyses">
      <div className="section-title">
        <h2>{t("Соңғы жазбалар")}</h2>
        <Link to="/history">{t("Тарихты ашу")}</Link>
      </div>
      <div className="recent-grid">
        {records
          .slice(0, 3)
          .map(displayRecord)
          .map((r) => (
            <article className="panel" key={r.id}>
              <span className="record-source">
                {r.source === "demo"
                  ? t("ДЕМО • AI талдауы емес")
                  : t("Менің талдауым")}
              </span>
              <h3>{categories[r.result.primary_category]}</h3>
              <p>{r.result.summary_kk}</p>
              <time dateTime={r.created_at}>{dateKK(r.created_at)}</time>
              <RiskBadge risk={r.result.risk_level} />
              <Link
                className="text-link"
                to="/history"
                state={{ recordId: r.id }}
              >
                {t("Нәтижені ашу")}
              </Link>
            </article>
          ))}
      </div>
    </section>
  );
}
export default function RecentAnalyses() {
  useLocale();
  const history = useHistory();
  if (history.isPending) return <Loading />;
  if (history.isError)
    return (
      <Notice>
        {t("Жергілікті тарихты оқу мүмкін болмады.")}{" "}
        <Link to="/history">{t("Тарихты ашу")}</Link>
      </Notice>
    );
  if (!history.data.records.length)
    return (
      <section className="panel">
        <h2>{t("Соңғы жазбалар")}</h2>
        <p>
          {t(
            "Сәтті талдауларды сақтау үшін талдау бетінде автоматты сақтауды қосыңыз.",
          )}
        </p>
        <Link to="/analyze">{t("Мәтінді талдау")}</Link>
      </section>
    );
  return <RecentRecords records={history.data.records} />;
}
