import { useLocale, t } from "../../i18n";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Brain, Check, Leaf } from "lucide-react";
import { Crisis, Notice, PageHeading } from "../../components/ui";
import { questions, reflect } from "./logic";
export default function Assessment() {
  useLocale();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(
    questions.map(() => null),
  );
  const [done, setDone] = useState(false);
  const q = questions[step];
  const result = reflect(answers);
  function answer(value: number | null) {
    setAnswers(answers.map((v, i) => (i === step ? value : v)));
  }
  return (
    <>
      <PageHeading
        eyebrow={t("ӨЗІҢІЗГЕ УАҚЫТ БӨЛІҢІЗ")}
        title={t("Менің эмоциялық жағдайым")}
        description={t(
          "Өзіңізді түсінуге көмектесетін жеті сұрақ. Бұл медициналық тест емес және диагноз қоймайды.",
        )}
      />
      <div className="assessment-wrap">
        {!done ? (
          <section className="panel assessment">
            <div className="assessment-meta">
              <Brain />
              <span>
                {step + 1} / {questions.length} {t("сұрақ")}
              </span>
              <span>{t("Жауаптар жіберілмейді")}</span>
            </div>
            <progress
              max={questions.length}
              value={step + 1}
              aria-label={t("Сұрақтар бойынша ілгерілеу")}
            />
            <fieldset key={q.id}>
              <legend>{q.title}</legend>
              <div className="answer-options">
                {q.options.map((text, i) => (
                  <label
                    className={answers[step] === i ? "selected" : ""}
                    key={text}
                  >
                    <input
                      type="radio"
                      name={q.id}
                      checked={answers[step] === i}
                      onChange={() => answer(i)}
                    />
                    <span>{text}</span>
                    {answers[step] === i && <Check size={18} />}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="assessment-actions">
              <button
                className="button secondary"
                disabled={step === 0}
                onClick={() => setStep(step - 1)}
              >
                {t("Артқа")}
              </button>
              <button
                className="button text"
                onClick={() => {
                  answer(null);
                  if (step === questions.length - 1) setDone(true);
                  else setStep(step + 1);
                }}
              >
                {t("Өткізіп жіберу")}
              </button>
              <button
                className="button primary"
                disabled={answers[step] === null}
                onClick={() =>
                  step === questions.length - 1
                    ? setDone(true)
                    : setStep(step + 1)
                }
              >
                {step === questions.length - 1
                  ? t("Қорытындыны көру")
                  : t("Келесі сұрақ")}
              </button>
            </div>
          </section>
        ) : (
          <section className="panel reflection">
            {result.immediateSafety && <Crisis />}
            <Leaf size={36} />
            <h2>{t("Өзіңізді тыңдауға уақыт бөлдіңіз")}</h2>
            <p>
              {result.answered === 0
                ? t(
                    "Сұрақтарға жауап берілмегендіктен, жеке қорытынды жасалмады.",
                  )
                : result.topics.length
                  ? t(
                      "Жауаптарыңыз төмендегі тақырыптарға назар аударғыңыз келуі мүмкін екенін көрсетеді.",
                    )
                  : t(
                      "Жауаптарыңызда қосымша назар қажет деп белгілеген тақырыптар жоқ. Көңіл күйіңіз өзгерсе, қолдау сұрауға болады.",
                    )}
            </p>
            {result.incomplete && (
              <Notice>
                {t(
                  "Кейбір сұрақтар өткізілді. Бұл қорытынды тек берілген жауаптарға сүйенеді.",
                )}
              </Notice>
            )}
            {result.topics.map((topic) => (
              <div className="reflection-topic" key={topic.id}>
                <h3>{topic.topic}</h3>
                <p>{topic.suggestion}</p>
              </div>
            ))}
            <Notice>
              {t(
                "Ешқандай балл немесе медициналық шек қолданылмайды. Қиындық күнделікті өміріңізге әсер етсе, білікті маманмен сөйлесуді қарастырыңыз.",
              )}
            </Notice>
            <div className="actions">
              <Link className="button primary" to="/assistant">
                {t("Көмекшімен сөйлесу")}
              </Link>
              <Link className="button secondary" to="/help-centers">
                {t("Адамнан қолдау алу")}
              </Link>
              <button
                className="button text"
                onClick={() => {
                  setAnswers(questions.map(() => null));
                  setStep(0);
                  setDone(false);
                }}
              >
                {t("Қайта бастау")}
              </button>
            </div>
          </section>
        )}
        <p className="privacy-caption">
          {t(
            "Жауаптар осы беттен шыққанда жойылады. Сыртқы AI қызметі қолданылмайды.",
          )}
        </p>
      </div>
    </>
  );
}
