import { useLocale, t } from "../i18n";
import { Component, type ReactNode, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertTriangle,
  Check,
  Info,
  LoaderCircle,
  PhoneCall,
  ShieldCheck,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { risks, type Analysis } from "../types";
export function Logo({ compact = false }: { compact?: boolean }) {
  useLocale();
  return (
    <span className="brand">
      <svg viewBox="0 0 48 52" fill="none" aria-hidden="true">
        <path
          d="M24 3 44 11v16c0 11-10 18-20 23C14 45 4 38 4 27V11L24 3Z"
          fill="currentColor"
        />
        <path d="M14 17h20v14H24l-7 5v-5h-3V17Z" fill="white" />
        <path
          d="m19 23 4 4 7-7"
          stroke="#0284C7"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && (
        <span>
          SafeSpace <b>AI</b>
          <small>{t("ЦИФРЛЫҚ ҚАУІПСІЗДІК ПЕН ҚОЛДАУ")}</small>
        </span>
      )}
    </span>
  );
}
export function Notice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "error" | "success";
}) {
  useLocale();
  const Icon =
    tone === "error" ? AlertTriangle : tone === "success" ? Check : Info;
  return (
    <div
      className={"notice " + tone}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon size={20} />
      <div>{children}</div>
    </div>
  );
}
export function Loading() {
  useLocale();
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" />
      {t("Жүктелуде…")}
    </div>
  );
}
export function Empty() {
  useLocale();
  return (
    <div className="empty">
      <ShieldCheck size={42} />
      <h2>{t("Әзірге талдау тарихы жоқ")}</h2>
      <p>
        {t("Әзірге талдау тарихы жоқ. Алғашқы мәтініңізді тексеріп көріңіз.")}
      </p>
      <Link className="button primary" to="/analyze">
        {t("Мәтінді талдау")}
      </Link>
    </div>
  );
}
export function Crisis({ compact = false }: { compact?: boolean }) {
  useLocale();
  return (
    <aside
      className={"crisis " + (compact ? "compact" : "")}
      aria-label={t("Шұғыл көмек")}
    >
      <PhoneCall size={24} />
      <div>
        <strong>{t("Қазір қауіп төніп тұр ма?")}</strong>
        <p>
          {t("Тікелей қауіп болса, Қазақстанда")} <a href="tel:112">112</a>{" "}
          {t("немесе")} <a href="tel:103">103</a> {t("нөміріне хабарласыңыз.")}
          {!compact &&
            t(
              " Мүмкін болса, қауіпсіз жерге барып, сенетін адамыңыздан жаныңызда болуын сұраңыз. Біз қызметтерге автоматты түрде хабарласпаймыз.",
            )}
        </p>
        <Link to="/help-centers">{t("Көмек қызметтерін көру")}</Link>
      </div>
    </aside>
  );
}
export function RiskBadge({ risk }: { risk: Analysis["risk_level"] }) {
  useLocale();
  return (
    <span className={"risk " + risk}>
      <ShieldCheck size={16} />
      {risks[risk]}
    </span>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  useLocale();
  return (
    <header className="page-heading">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  );
}
export function Confirm({
  label,
  title,
  description,
  onConfirm,
  danger = false,
}: {
  label: string;
  title: string;
  description: string;
  onConfirm: () => Promise<void> | void;
  danger?: boolean;
}) {
  useLocale();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className={"button " + (danger ? "danger" : "secondary")}>
        {label}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="actions">
            <Dialog.Close className="button secondary" disabled={busy}>
              {t("Бас тарту")}
            </Dialog.Close>
            <button
              className="button danger"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onConfirm();
                  setOpen(false);
                } catch {
                  setError(
                    t("Әрекетті орындау мүмкін болмады. Қайта көріңіз."),
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? t("Орындалуда…") : t("Растау")}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function MobileMenu({ children }: { children: ReactNode }) {
  useLocale();
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="mobile-panel">
        <Dialog.Title>{t("Мәзір")}</Dialog.Title>
        <Dialog.Description className="sr-only">
          {t("Платформа бөлімдері")}
        </Dialog.Description>
        <Dialog.Close
          className="icon-button close"
          aria-label={t("Мәзірді жабу")}
        >
          <X />
        </Dialog.Close>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  );
}
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <main className="container empty">
          <h1>{t("Бетті ашу мүмкін болмады")}</h1>
          <p>{t("Бетті жаңартып, қайта көріңіз.")}</p>
          <button className="button primary" onClick={() => location.reload()}>
            {t("Қайта жүктеу")}
          </button>
        </main>
      );
    return this.props.children;
  }
}
export async function copyText(text: string) {
  await navigator.clipboard.writeText(text);
}
