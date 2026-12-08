import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Brain,
  Check,
  HandHeart,
  LockKeyhole,
  MessageCircleHeart,
  ScanText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Crisis } from "../components/ui";
function SafetyArt() {
  return (
    <div className="safety-art">
      <svg className="orbit" viewBox="0 0 480 400" aria-hidden="true">
        <defs>
          <linearGradient id="shield" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#38bdf8" />
            <stop offset="1" stopColor="#0369a1" />
          </linearGradient>
          <pattern
            id="dots"
            width="22"
            height="22"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="1" fill="#a5d9ee" />
          </pattern>
        </defs>
        <rect width="480" height="400" fill="url(#dots)" />
        <circle cx="255" cy="210" r="150" fill="none" stroke="#bae6fd" />
        <circle
          cx="255"
          cy="210"
          r="110"
          fill="none"
          stroke="#bae6fd"
          strokeDasharray="5 8"
        />
        <path
          d="m255 88 89 35v87c0 56-45 89-89 113-44-24-89-57-89-113v-87Z"
          fill="url(#shield)"
        />
        <path
          d="m255 108 72 28v73c0 43-33 73-72 94-39-21-72-51-72-94v-73Z"
          fill="none"
          stroke="#7dd3fc"
        />
        <path d="M217 167h76v57h-32l-27 22v-22h-17Z" fill="white" />
        <path
          d="m239 193 13 12 23-25"
          fill="none"
          stroke="#0284c7"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="art-label art-top">
        <span className="art-icon">
          <MessageCircleHeart />
        </span>
        <div>
          <strong>Әр сөз маңызды</strong>
          <small>Қолдау тыңдаудан басталады</small>
        </div>
      </div>
      <div className="art-label art-bottom">
        <span className="art-icon green">
          <ShieldCheck />
        </span>
        <div>
          <strong>Қауіпсіздік — ортақ құндылық</strong>
          <small>Өзіңізге қамқор болыңыз</small>
        </div>
      </div>
      <span className="art-caption">ҚАУІПСІЗ ҚАРЫМ-ҚАТЫНАС КЕҢІСТІГІ</span>
    </div>
  );
}
const steps = [
  [
    "Мәтінді енгізу",
    "Мазалаған хабарламаны енгізіңіз. Аты-жөн мен жеке мәліметтерді алып тастаңыз.",
  ],
  [
    "Талдау",
    "Келісім бергеннен кейін AI хабарламаның мазмұны мен контекстін қарастырады.",
  ],
  [
    "Нәтиже",
    "Ықтимал қауіп түрін, түсіндірмені және контекст шектеулерін көріңіз.",
  ],
  [
    "Ұсыныс",
    "Өзіңізге сай қауіпсіздік қадамдарын таңдаңыз немесе адамнан көмек сұраңыз.",
  ],
];
export default function Home() {
  const [step, setStep] = useState(0);
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">
            <ShieldCheck size={16} /> СЕНІМ. ҚОЛДАУ. ҚАУІПСІЗДІК.
          </span>
          <h1>
            Қауіпсіз цифрлық орта — <em>әр адамның құқығы</em>
          </h1>
          <p>
            SafeSpace AI — интернеттегі қорлау, кибербуллинг және агрессиялық
            мазмұнды анықтауға, психологиялық қолдау алуға және қажетті көмекке
            бағытталуға мүмкіндік беретін интеллектуалды платформа
          </p>
          <div className="actions">
            <Link className="button primary" to="/analyze">
              <ScanText size={18} />
              Мәтінді талдау
            </Link>
            <Link className="button secondary" to="/assistant">
              Психологиялық көмек алу
            </Link>
          </div>
          <Link className="quiet-link" to="/assistance">
            <HandHeart size={17} /> Анонимді көмек
          </Link>
          <div className="hero-trust">
            <span>
              <Check size={15} />
              Тіркелусіз
            </span>
            <span>
              <Check size={15} />
              Қазақ тілінде
            </span>
            <span>
              <Check size={15} />
              Таңдау өзіңізде
            </span>
          </div>
        </div>
        <SafetyArt />
      </section>
      <section className="section">
        <div className="section-title">
          <div>
            <span className="eyebrow">АЛҒАШҚЫ ҚАДАМ</span>
            <h2>Бүгін сізге қандай қолдау керек?</h2>
          </div>
          <p>Өзіңізге ыңғайлы жолды таңдаңыз.</p>
        </div>
        <div className="feature-grid">
          {[
            [
              ScanText,
              "Мәтінді талдау",
              "Хабарламадағы ықтимал қорлау, қысым мен қауіп белгілерін түсініңіз.",
              "/analyze",
              "blue",
            ],
            [
              MessageCircleHeart,
              "Сізді тыңдайтын көмекші",
              "Сезіміңізбен бөлісіп, келесі қадамыңызды ойластырыңыз.",
              "/assistant",
              "purple",
            ],
            [
              Brain,
              "Өзіңізге көңіл бөліңіз",
              "Қысқа сұрақтар арқылы эмоциялық жағдайыңызға назар аударыңыз.",
              "/assessment",
              "green",
            ],
          ].map(([Icon, title, desc, to, color]) => {
            const I = Icon as typeof ScanText;
            return (
              <Link
                className={"feature-card " + color}
                to={to as string}
                key={title as string}
              >
                <span className="feature-icon">
                  <I size={26} />
                </span>
                <h3>{title as string}</h3>
                <p>{desc as string}</p>
                <span className="card-action">Бастау</span>
              </Link>
            );
          })}
        </div>
      </section>
      <section className="workflow section">
        <div>
          <span className="eyebrow">ҚАЛАЙ ЖҰМЫС ІСТЕЙДІ?</span>
          <h2>
            Түсінуден — <br />
            қауіпсіз әрекетке
          </h2>
          <p>AI тұжырымы — кеңес. Ол диагноз немесе құқықтық қорытынды емес.</p>
        </div>
        <div className="workflow-main">
          <div
            className="step-tabs"
            role="tablist"
            aria-label="Талдау қадамдары"
          >
            {steps.map(([title], i) => (
              <button
                key={title}
                role="tab"
                id={"step-" + i}
                aria-controls="step-panel"
                aria-selected={step === i}
                tabIndex={step === i ? 0 : -1}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                    e.preventDefault();
                    const next = (step + (e.key === "ArrowRight" ? 1 : 3)) % 4;
                    setStep(next);
                    document.getElementById("step-" + next)?.focus();
                  }
                }}
                onClick={() => setStep(i)}
              >
                <span>{i + 1}</span>
                {title}
              </button>
            ))}
          </div>
          <div id="step-panel" role="tabpanel" aria-labelledby={"step-" + step}>
            <h3>{steps[step][0]}</h3>
            <p>{steps[step][1]}</p>
          </div>
        </div>
      </section>
      <section className="split-section section">
        <div className="editorial-card">
          <BookIcon />
          <span className="eyebrow">ЦИФРЛЫҚ САУАТТЫЛЫҚ</span>
          <h2>
            Әзіл мен қорлаудың
            <br />
            арасын ажырату
          </h2>
          <p>
            Жағымсыз хабарламаны елемеу әрдайым оңай емес. Қайталанатын қысым
            белгілерін танып, дәлелді қауіпсіз сақтау мен шағымдану жолдарын
            біліңіз.
          </p>
          <Link className="text-link" to="/resources">
            Қауіпсіздік нұсқаулығын оқу
          </Link>
        </div>
        <div className="support-card">
          <MessageCircleHeart size={34} />
          <h2>
            Бәрін жалғыз көтеру
            <br />
            міндетті емес
          </h2>
          <p>
            Сенетін адаммен сөйлесу — көмекке бастайтын қадам. Ойыңызды
            жинақтап, қолдау сұрауға дайындалуға болады.
          </p>
          <Link className="button secondary" to="/assistance">
            Өтініш дайындау
          </Link>
        </div>
      </section>
      <section className="trust-strip">
        <LockKeyhole size={30} />
        <div>
          <h3>Құпиялылық — саналы таңдау</h3>
          <p>
            Талдау мәтінін серверде сақтамаймыз. AI-ға жіберу мен браузерге
            сақтау тек келісіміңізбен орындалады.
          </p>
        </div>
        <Link to="/privacy">Толығырақ</Link>
      </section>
      <div className="section">
        <Crisis compact />
      </div>
    </>
  );
}
function BookIcon() {
  return (
    <span className="editorial-decoration" aria-hidden="true">
      <Sparkles size={64} />
    </span>
  );
}
