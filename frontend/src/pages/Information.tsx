import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  BookOpen,
  ExternalLink,
  LockKeyhole,
  PhoneCall,
  ShieldCheck,
} from "lucide-react";
import { api, dateKK } from "../services/api";
import { clearRecords } from "../services/history";
import type { Article, Center } from "../types";
import {
  Confirm,
  Crisis,
  Loading,
  Notice,
  PageHeading,
} from "../components/ui";
export function Resources() {
  const data = useQuery({
    queryKey: ["resources"],
    queryFn: ({ signal }) => api<Article[]>("/resources", undefined, signal),
  });
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("");
  const topics = [...new Set(data.data?.map((a) => a.topic_kk))];
  const filtered = data.data?.filter(
    (a) =>
      (!topic || a.topic_kk === topic) &&
      (a.title_kk + " " + a.summary_kk + " " + a.paragraphs_kk.join(" "))
        .toLocaleLowerCase("kk-KZ")
        .includes(search.toLocaleLowerCase("kk-KZ")),
  );
  return (
    <>
      <PageHeading
        eyebrow="БІЛІМ — ҚАУІПСІЗДІКТІҢ НЕГІЗІ"
        title="Цифрлық қауіпсіздік"
        description="Күнделікті онлайн өмірге арналған түсінікті нұсқаулықтар. Оқыңыз, өзіңізге сай қадамдарды таңдаңыз."
      />
      <div className="resource-filters">
        <label>
          Материал іздеу
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Мысалы, аккаунтты қорғау"
          />
        </label>
        <label>
          Тақырып
          <select value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="">Барлық тақырып</option>
            {topics.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      {data.isPending ? (
        <Loading />
      ) : data.isError ? (
        <Notice tone="error">
          {data.error.message}
          <button className="text-link" onClick={() => data.refetch()}>
            Қайта жүктеу
          </button>
        </Notice>
      ) : !filtered?.length ? (
        <Notice>Сұрауыңызға сай материал табылмады.</Notice>
      ) : (
        <div className="article-grid">
          {filtered.map((a) => (
            <article className="panel article" key={a.id}>
              <BookOpen size={24} />
              <span className="eyebrow">{a.topic_kk}</span>
              <h2>{a.title_kk}</h2>
              <p>{a.summary_kk}</p>
              <details>
                <summary>Толық оқу</summary>
                {a.paragraphs_kk.map((p) => (
                  <p key={p}>{p}</p>
                ))}
                <h3>Қысқа тексеру тізімі</h3>
                {a.checklist_kk.map((item) => (
                  <label className="checkbox" key={item}>
                    <input type="checkbox" />
                    {item}
                  </label>
                ))}
                <a
                  className="source-link"
                  href={a.source_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ресми дереккөз <ExternalLink size={14} />
                </a>
                <Link to="/help-centers">Көмекке жүгіну</Link>
              </details>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
export function HelpCenters() {
  const data = useQuery({
    queryKey: ["centers"],
    queryFn: ({ signal }) => api<Center[]>("/help-centers", undefined, signal),
  });
  return (
    <>
      <PageHeading
        eyebrow="ҚОЛДАУҒА ЖОЛ БАР"
        title="Қайда жүгінуге болады?"
        description="Қазақстандағы ресми дереккөздер арқылы тексерілген қызметтер. Қызметтердің жұмыс тәртібі өзгеруі мүмкін."
      />
      <Crisis />
      {data.isPending ? (
        <Loading />
      ) : data.isError ? (
        <Notice tone="error">
          {data.error.message}
          <button className="text-link" onClick={() => data.refetch()}>
            Қайта жүктеу
          </button>
        </Notice>
      ) : (
        <div className="centers-grid">
          {data.data.map((c) => (
            <article className="panel center-card" key={c.id}>
              <div className="center-top">
                <PhoneCall />
                <span className="verified">
                  <ShieldCheck size={16} />
                  Дереккөз тексерілген
                </span>
              </div>
              <h2>{c.name_kk}</h2>
              <p>{c.description_kk}</p>
              <a className="phone-number" href={"tel:" + c.phone}>
                {c.phone}
              </a>
              {c.availability_kk && <p>{c.availability_kk}</p>}
              <p className="fine-print">{c.eligibility_kk}</p>
              <div className="source-line">
                <a
                  href={c.official_source_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ресми дереккөз <ExternalLink size={14} />
                </a>
                <span>Тексерілген: {dateKK(c.verified_at, false)}</span>
              </div>
            </article>
          ))}
        </div>
      )}
      <Notice>
        SafeSpace AI бұл ұйымдардың атынан әрекет етпейді және қоңырау шалмайды.
        Көмекке өзіңіз хабарласуыңыз қажет. Қызметтің құпиялылық шарттарын
        нақтылауға болады.
      </Notice>
    </>
  );
}
export function Privacy() {
  const cache = useQueryClient();
  const [deleted, setDeleted] = useState(false);
  return (
    <>
      <PageHeading
        eyebrow="АШЫҚ ӘРІ ТҮСІНІКТІ"
        title="Құпиялылық саясаты"
        description="Қандай дерек қайда өңделетінін білуге және өз сақталған деректеріңізді басқаруға құқығыңыз бар."
      />
      <article className="panel prose">
        <LockKeyhole size={32} />
        <h2>Сіз басқаратын деректер</h2>
        <p>
          Тіркелу талап етілмейді. Талдауға енгізілген мәтін мен чат серверлік
          дерекқорға сақталмайды. Чат пен эмоциялық сауалнама жауаптары осы
          беттен шыққанда жойылады. Сауалнама жауаптары серверге немесе AI
          қызметіне жіберілмейді.
        </p>
        <h2>Сыртқы AI қызметіне беру</h2>
        <p>
          Талдау немесе чат үшін келісім бергенде, мәтін, қосымша контекст және
          чаттағы алдыңғы хабарламалар сервер арқылы бапталған AI провайдеріне
          беріледі. Провайдердің сақтау тәртібі оның шарттары мен әкімшінің
          келісіміне байланысты. Біз сыртқы қызметтің деректерді сақтамауына
          кепілдік бермейміз.
        </p>
        <h2>Браузердегі тарих</h2>
        <p>
          Тек өзіңіз сақтаған талдаулар IndexedDB жадында қалады. Бастапқы мәтін
          әдепкіде сақталмайды. Сақтаған қорытындыда сіз туралы ақпарат болуы
          мүмкін. Бұл деректер шифрланған жеке қойма емес: ортақ браузерді
          қолданған адам оларды көре алады. Тарих басқа құрылғылармен
          синхрондалмайды.
        </p>
        <h2>Анонимді көмек сұрауы</h2>
        <p>
          Ұйыммен байланыс қосылмаса, дайындалған өтініш серверге жіберілмейді.
          Нақты интеграция қосылған кезде ұйымға өтініш сипаттамасы, санат және
          қажет көмек түрі тек келісіммен беріледі. Серверде өтініш мәтінінің
          орнына күйі, мерзімі және қорғалған сәйкестендіргіштер сақталады.
          Әдепкі сақтау мерзімі — 30 күн. Қабылдаушы ұйымның өз сақтау саясаты
          бар.
        </p>
        <h2>Техникалық деректер және анонимдік шегі</h2>
        <p>
          Интернет байланысында IP мекенжайы серверге көрінеді. Сұрау жиілігін
          шектеу үшін қысқа мерзімді хэш қолданылады. Қолданба журналдарына
          мәтін, сұрау мазмұны немесе AI жауаптары жазылмайды. Жарнама, жасырын
          аналитика және үшінші тараптың бақылау сценарийлері қолданылмайды.
          Хостинг пен сыртқы провайдерлердің техникалық журналдары бөлек
          тексерілуі тиіс.
        </p>
        <h2>Жергілікті деректерді жою</h2>
        <p>
          Төмендегі әрекет осы браузерде сақталған талдау тарихын және оған
          негізделген статистиканы өшіреді. Ол бұрын сыртқы провайдерге немесе
          ұйымға жіберілген деректерді жоймайды.
        </p>
        <Confirm
          label="Барлық жергілікті тарихты өшіру"
          title="Жергілікті деректерді жою керек пе?"
          description="Талдау тарихы мен статистика тазарады. Бұл әрекетті қайтару мүмкін емес."
          danger
          onConfirm={async () => {
            await clearRecords();
            await cache.invalidateQueries({ queryKey: ["history"] });
            setDeleted(true);
          }}
        />
        {deleted && <Notice tone="success">Жергілікті тарих өшірілді.</Notice>}
        <h2>Пайдалану шектері</h2>
        <p>
          Платформа толық анонимдік, абсолютті құпиялылық немесе құқықтық
          талаптарға сәйкестік туралы кепілдік бермейді. Қоғамдық іске қосу
          алдында оператор деректерді өңдеу шарттарын, Қазақстандағы сақтау
          талаптарын және пайдаланушылардың өтініштерін қабылдайтын байланыс
          арнасын тексеріп жариялауы тиіс.
        </p>
        <Link to="/about">Платформа туралы</Link>
      </article>
    </>
  );
}
export function About() {
  return (
    <>
      <PageHeading
        eyebrow="АДАМҒА БАҒЫТТАЛҒАН ТЕХНОЛОГИЯ"
        title="Платформа туралы"
        description="SafeSpace AI — цифрлық қауіпсіздік пен эмоциялық қолдауға арналған ақпараттық құрал."
      />
      <article className="panel prose">
        <ShieldCheck size={36} />
        <h2>Мақсатымыз</h2>
        <p>
          Қауіпті онлайн қарым-қатынас белгілерін түсінуге, сезіміңізге назар
          аударуға және қажет кезде адамнан қолдау сұрауға көмектесу.
          Құпиялылық, түсінікті тіл және саналы таңдау — өнімнің негізгі
          қағидалары.
        </p>
        <h2>AI мүмкіндігі мен шегі</h2>
        <p>
          AI мәтінді қате түсінуі мүмкін. Ол психолог, дәрігер, заңгер немесе
          жедел қызмет емес. Талдау диагноз қоймайды, қылмысты растамайды және
          қауіпсіздікті кепілдендірмейді. Көмекші эмоциялық қолдау мен цифрлық
          қауіпсіздік тақырыптарымен шектеледі.
        </p>
        <h2>Көмек әртүрлі болуы мүмкін</h2>
        <p>
          AI қосылмаған кезде де сауалнама, қауіпсіздік материалдары, жергілікті
          тарих және көмек қызметтерінің анықтамалығы қолжетімді. Қиын жағдайды
          жалғыз шешуге міндетті емессіз.
        </p>
        <div className="actions">
          <Link className="button primary" to="/resources">
            Қауіпсіздік материалдары
          </Link>
          <Link className="button secondary" to="/help-centers">
            Көмек қызметтері
          </Link>
        </div>
      </article>
    </>
  );
}
export function NotFound() {
  return (
    <div className="empty">
      <ShieldCheck size={48} />
      <h1>Бет табылмады</h1>
      <p>Мекенжай өзгерген болуы мүмкін. Қажетті бөлімді мәзірден таңдаңыз.</p>
      <Link className="button primary" to="/">
        Басты бетке оралу
      </Link>
    </div>
  );
}
