import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  BookOpen,
  Brain,
  ChartNoAxesCombined,
  HandHeart,
  History,
  Home,
  LifeBuoy,
  LockKeyhole,
  Menu,
  MessageCircleHeart,
  PhoneCall,
  ScanText,
  ShieldCheck,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { motion, useReducedMotion } from "motion/react";
import { Logo, MobileMenu } from "../components/ui";
const primary = [
  ["/", "Басты бет", Home],
  ["/analyze", "Мәтінді талдау", ScanText],
  ["/assistant", "Психологиялық көмекші", MessageCircleHeart],
  ["/assessment", "Эмоциялық жағдай", Brain],
  ["/assistance", "Анонимді көмек", HandHeart],
] as const;
const secondary = [
  ["/resources", "Цифрлық қауіпсіздік", BookOpen],
  ["/help-centers", "Көмек қызметтері", LifeBuoy],
  ["/history", "Талдау тарихы", History],
  ["/statistics", "Статистика", ChartNoAxesCombined],
] as const;
export default function Layout() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  const previousPath = useRef(location.pathname);
  const current =
    [
      ...primary,
      ...secondary,
      ["/privacy", "Құпиялылық саясаты"],
      ["/about", "Платформа туралы"],
    ].find(([path]) => path === location.pathname)?.[1] || "Бет табылмады";
  useEffect(() => {
    document.title = `${current} — SafeSpace AI`;
    window.scrollTo({ top: 0 });
    if (previousPath.current !== location.pathname) {
      document.getElementById("main-content")?.focus({ preventScroll: true });
      previousPath.current = location.pathname;
    }
  }, [location.pathname, current]);
  const nav = (
    <>
      <div className="nav-caption">СІЗГЕ АРНАЛҒАН ҚОЛДАУ</div>
      {primary.map(([path, label, Icon]) => (
        <NavLink key={path} to={path} end onClick={() => setOpen(false)}>
          <Icon size={20} />
          {label}
        </NavLink>
      ))}
      <div className="nav-caption secondary-caption">ПАЙДАЛЫ АҚПАРАТ</div>
      {secondary.map(([path, label, Icon]) => (
        <NavLink key={path} to={path} onClick={() => setOpen(false)}>
          <Icon size={20} />
          {label}
        </NavLink>
      ))}
    </>
  );
  return (
    <>
      <a className="skip-link" href="#main-content">
        Негізгі мазмұнға өту
      </a>
      <header className="topbar">
        <Link to="/" aria-label="SafeSpace AI — Басты бет">
          <Logo />
        </Link>
        <div className="topbar-right">
          <span className="locale">
            ҚАЗ <span>Қазақстан</span>
          </span>
          <Link className="urgent-link" to="/help-centers">
            <PhoneCall size={17} />
            Шұғыл көмек
          </Link>
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger
              className="icon-button menu-trigger"
              aria-label="Мәзірді ашу"
            >
              <Menu />
            </Dialog.Trigger>
            <MobileMenu>
              <nav>{nav}</nav>
            </MobileMenu>
          </Dialog.Root>
        </div>
      </header>
      <div className="app-shell">
        <aside className="sidebar">
          <nav aria-label="Негізгі навигация">{nav}</nav>
          <div className="sidebar-note">
            <LockKeyhole size={22} />
            <strong>
              Сіздің кеңістігіңіз.
              <br />
              Сіздің таңдауыңыз.
            </strong>
            <p>Тіркелу қажет емес. Жергілікті тарихты өзіңіз басқарасыз.</p>
            <Link to="/privacy">Құпиялылық туралы</Link>
          </div>
          <Link className="sidebar-about" to="/about">
            <ShieldCheck size={16} /> Платформа туралы
          </Link>
        </aside>
        <div className="main-wrap">
          <main id="main-content" tabIndex={-1}>
            <div className="breadcrumb">
              <Link to="/">SafeSpace AI</Link>
              <span>/</span>
              <span>{current}</span>
            </div>
            <motion.div
              key={location.pathname}
              initial={
                reduced || location.pathname === "/help-centers"
                  ? false
                  : { opacity: 0, y: 8 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              <Outlet />
            </motion.div>
          </main>
          <footer>
            <span>© {new Date().getFullYear()} SafeSpace AI</span>
            <nav aria-label="Қосымша навигация">
              <Link to="/privacy">Құпиялылық</Link>
              <Link to="/about">Платформа туралы</Link>
              <Link to="/help-centers">Көмек қызметтері</Link>
            </nav>
            <p>
              Ақпараттық қолдау. Кәсіби көмек пен шұғыл қызметтердің орнын
              алмастырмайды.
            </p>
          </footer>
        </div>
      </div>
    </>
  );
}
