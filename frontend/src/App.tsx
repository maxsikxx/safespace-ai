import { useLocale } from "./i18n";
import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import Layout from "./layouts/Layout";
import Home from "./pages/Home";
import { Loading } from "./components/ui";
import { useHistorySync } from "./services/useHistory";
const Analyzer = lazy(() => import("./features/analyzer/Analyzer"));
const Assistant = lazy(() => import("./features/assistant/Assistant"));
const Assessment = lazy(() => import("./features/assessment/Assessment"));
const Assistance = lazy(() => import("./features/assistance/Assistance"));
const History = lazy(() => import("./features/history/History"));
const Statistics = lazy(() => import("./features/statistics/Statistics"));
const Resources = lazy(() =>
  import("./pages/Information").then((m) => ({ default: m.Resources })),
);
const HelpCenters = lazy(() =>
  import("./pages/Information").then((m) => ({ default: m.HelpCenters })),
);
const Privacy = lazy(() =>
  import("./pages/Information").then((m) => ({ default: m.Privacy })),
);
const About = lazy(() =>
  import("./pages/Information").then((m) => ({ default: m.About })),
);
const NotFound = lazy(() =>
  import("./pages/Information").then((m) => ({ default: m.NotFound })),
);
export default function App() {
  useLocale();
  useHistorySync();
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="analyze" element={<Analyzer />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="assessment" element={<Assessment />} />
          <Route path="assistance" element={<Assistance />} />
          <Route path="resources" element={<Resources />} />
          <Route path="help-centers" element={<HelpCenters />} />
          <Route path="history" element={<History />} />
          <Route path="statistics" element={<Statistics />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
