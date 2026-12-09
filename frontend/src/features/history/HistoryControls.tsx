import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { t, useLocale } from "../../i18n";
import { useHistorySettings } from "../../services/useHistory";
import {
  addDemoRecords,
  removeDemoRecords,
  setAutoSave,
} from "../../services/history";
import { Confirm, Notice } from "../../components/ui";
import type { SavedRecord } from "../../types";

export function LocalHistorySettings({
  disabled = false,
}: {
  disabled?: boolean;
}) {
  useLocale();
  const settings = useHistorySettings();
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [pendingChoice, setPendingChoice] = useState<boolean | null>(null);
  return (
    <div className="local-history-settings">
      <label className="checkbox">
        <input
          id="history-autosave"
          type="checkbox"
          checked={pendingChoice ?? settings.data?.autoSave ?? false}
          disabled={disabled || busy || settings.isPending || settings.isError}
          onChange={async (e) => {
            const enabled = e.target.checked;
            setPendingChoice(enabled);
            setBusy(true);
            setError(false);
            try {
              await setAutoSave(enabled);
              cache.setQueryData(["history-settings"], { autoSave: enabled });
            } catch {
              setError(true);
            } finally {
              setPendingChoice(null);
              setBusy(false);
            }
          }}
        />
        {t("Сәтті талдау нәтижелерін осы браузерде автоматты сақтау")}
      </label>
      <p className="fine-print">
        {t(
          "Бір рет қосыңыз: келесі сәтті талдаулар тарих пен статистикаға автоматты түседі. Бастапқы мәтін сақталмайды, бірақ қорытындыда сезімтал мәлімет болуы мүмкін. Ортақ құрылғыда абай болыңыз.",
        )}
      </p>
      {(error || settings.isError) && (
        <Notice tone="error">
          {t("Сақтау баптауын оқу немесе өзгерту мүмкін болмады.")}{" "}
          <button
            type="button"
            className="text-link"
            onClick={() => settings.refetch()}
          >
            {t("Қайта көру")}
          </button>
        </Notice>
      )}
    </div>
  );
}

export type RecordSource = "all" | "analysis" | "demo";
export function selectSource(records: SavedRecord[], source: RecordSource) {
  return records.filter(
    (r) =>
      source === "all" ||
      (source === "demo" ? r.source === "demo" : r.source !== "demo"),
  );
}

export function HistoryControls({
  records,
  source,
  onSource,
}: {
  records: SavedRecord[];
  source: RecordSource;
  onSource: (s: RecordSource) => void;
}) {
  useLocale();
  const cache = useQueryClient();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const demos = records.filter((r) => r.source === "demo").length;
  return (
    <section className="panel history-controls">
      <LocalHistorySettings />
      <p>
        {t(
          "Чат хабарламалары мен сауалнама жауаптары талдау тарихына кірмейді. Тарих осы браузерде және осы сайт адресінде ғана сақталады.",
        )}
      </p>
      {!!demos && (
        <Notice>
          {t(
            "Демонстрациялық жазбалар бар. Олар AI талдауы немесе сіздің жеке деректеріңіз емес; жеке нәтижелерден бөлек белгіленген.",
          )}{" "}
          {t("Демо жазба саны:")} {demos}
        </Notice>
      )}
      <div className="actions">
        <label>
          {t("Қай жазбалар көрсетілсін?")}
          <select
            aria-label={t("Қай жазбалар көрсетілсін?")}
            value={source}
            onChange={(e) => onSource(e.target.value as RecordSource)}
          >
            <option value="all">{t("Барлығы, демо жазбалармен")}</option>
            <option value="analysis">{t("Тек менің талдауларым")}</option>
            <option value="demo">{t("Тек демо жазбалар")}</option>
          </select>
        </label>
        <button
          className="button secondary"
          disabled={busy || demos === 6}
          onClick={async () => {
            setBusy(true);
            setError(false);
            try {
              await addDemoRecords();
              onSource("all");
              void cache.invalidateQueries({ queryKey: ["history"] });
            } catch {
              setError(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t("Демо жазбаларды қосу")}
        </button>
        {!!demos && (
          <Confirm
            label={t("Демо жазбаларды өшіру")}
            title={t("Тек демо жазбаларды өшіру керек пе?")}
            description={t("Сіздің сақталған талдауларыңыз қалады.")}
            onConfirm={async () => {
              await removeDemoRecords();
              onSource("all");
              void cache.invalidateQueries({ queryKey: ["history"] });
            }}
          />
        )}
      </div>
      {error && (
        <Notice tone="error">
          {t("Демо жазбаларды сақтау мүмкін болмады.")}
        </Notice>
      )}
    </section>
  );
}
