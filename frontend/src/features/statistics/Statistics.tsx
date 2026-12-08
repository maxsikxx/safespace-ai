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
import { useHistory } from "../history/History";
import { Empty, Loading, Notice, PageHeading } from "../../components/ui";
export default function Statistics() {
  const history = useHistory();
  const reduced = useReducedMotion();
  const data = statistics(history.data?.records ?? []);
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
        eyebrow="ЖЕКЕ ЖЕРГІЛІКТІ ДЕРЕКТЕР"
        title="Статистика"
        description="Тек осы браузерде сақтауға келісім берген талдауларыңыз. Бұл қоғамдағы жағдайдың көрсеткіші емес."
      />
      {history.isPending ? (
        <Loading />
      ) : history.isError ? (
        <Notice tone="error">Статистиканы жүктеу мүмкін болмады.</Notice>
      ) : !data.total ? (
        <Empty />
      ) : (
        <>
          <div className="stats-summary">
            <div className="panel">
              <span>Сақталған талдау</span>
              <strong>{data.total}</strong>
            </div>
            <div className="panel">
              <span>Кездескен санат</span>
              <strong>{data.categories.length}</strong>
            </div>
            <div className="panel">
              <span>Талдау сақталған күн</span>
              <strong>{data.days.length}</strong>
            </div>
          </div>
          <div className="chart-grid">
            {[
              ["Санаттар бойынша", byCategory],
              ["Қауіп деңгейі бойынша", byRisk],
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
                        name="Талдау саны"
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
            <h2>Күндер бойынша талдаулар</h2>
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
                    name="Талдау саны"
                    stroke="#0284c7"
                    strokeWidth={3}
                    isAnimationActive={!reduced}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <details>
              <summary>Кесте түрінде көру</summary>
              <table>
                <thead>
                  <tr>
                    <th>Күн</th>
                    <th>Талдау саны</th>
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
