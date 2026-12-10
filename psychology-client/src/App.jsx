import { lazy, Suspense, useEffect } from "react";
import { Compass, Lock, UserRound } from "lucide-react";
import { Route, Routes, useLocation, useParams } from "react-router";
import Header from "./components/Header";
import Footer from "./components/Footer";
import { EmptyState, Loader } from "./components/ui";
import Home from "./pages/Home";
import CatalogPage from "./pages/Catalog";
import TestsPage from "./pages/Tests";
import QuestionsPage from "./pages/Questions";
import ProfilePage from "./pages/Profile";
import AuthPage from "./pages/Auth";
import HelpPage from "./pages/Help";
import SpecialistsPage from "./pages/Specialists";
import { navigate } from "./router";
import { useAuth } from "./auth/context";

const AdminPage = lazy(() => import("./pages/Admin"));
const WorkPage = lazy(() => import("./pages/Work"));

const PAGES = {
  home: { component: Home, title: "Психологическая поддержка онлайн" },
  faq: { component: Home, title: "Частые вопросы" },
  consultations: { component: CatalogPage, title: "Консультации", path: "consultations/:param?" },
  tests: { component: TestsPage, title: "Психологические тесты", path: "tests/:param?" },
  specialists: { component: SpecialistsPage, title: "Специалисты", path: "specialists/:param?" },
  ask: { component: QuestionsPage, title: "Анонимный вопрос психологу", path: "ask/:param?" },
  help: { component: HelpPage, title: "Самопомощь" },
  profile: { component: ProfilePage, title: "Личный кабинет", private: true },
  work: { component: WorkPage, title: "Рабочее место психолога", private: true, role: "psychologist" },
  admin: { component: AdminPage, title: "Администрирование", private: true, role: "admin" },
  auth: { component: AuthPage, title: "Вход" },
};

function NotFound() {
  return (
    <section className="page">
      <EmptyState icon={Compass} title="Страница не найдена" text="Возможно, ссылка устарела или в ней опечатка.">
        <button className="btn btn-primary" onClick={() => navigate("")}>
          На главную
        </button>
      </EmptyState>
    </section>
  );
}

function Screen({ page }) {
  const { pathname, search } = useLocation();
  const { param = null } = useParams();
  const query = Object.fromEntries(new URLSearchParams(search));
  const { user, checking, homePage } = useAuth();
  const entry = PAGES[page];

  useEffect(() => {
    document.title = entry ? `${entry.title} — MindCare` : "Страница не найдена — MindCare";
  }, [entry]);

  let content;
  if (!entry) {
    content = <NotFound />;
  } else if (checking) {
    content = <Loader />;
  } else if (entry.private && !user) {
    content = <AuthPage query={{ next: pathname.slice(1) + search }} />;
  } else if (entry.role && user.role !== entry.role) {
    content = (
      <section className="page">
        <EmptyState icon={Lock} title="Раздел недоступен" text="Этот раздел предназначен для другой роли пользователя.">
          <button className="btn btn-primary" onClick={() => navigate(homePage)}>Перейти в свой раздел</button>
        </EmptyState>
      </section>
    );
  } else if (page === "auth" && user) {
    content = (
      <section className="page">
        <EmptyState icon={UserRound} title={`Вы вошли как ${user.nickname}`} text="Можно перейти в личный кабинет или продолжить с того места, где остановились.">
          <button className="btn btn-primary" onClick={() => navigate(query.next || homePage)}>
            {query.next ? "Продолжить" : "Перейти"}
          </button>
        </EmptyState>
      </section>
    );
  } else {
    const Page = entry.component;
    content = (
      <Suspense fallback={<Loader />}>
        <Page param={param} query={query} page={page} />
      </Suspense>
    );
  }

  return (
    <div className="app">
      <Header currentPage={page} />
      <main className="main-content" id="main">
        {import.meta.env.VITE_COURSEWORK_DEMO === "true" && (
          <div className="container">
            <p className="alert alert-info">Учебная демоверсия. Используйте вымышленные данные. Консультации демонстрационные.</p>
          </div>
        )}
        <div className="container">{content}</div>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname, search]);

  return (
    <Routes>
      <Route index element={<Screen page="home" />} />
      {Object.entries(PAGES).map(([page, { path = page }]) => (
        <Route key={page} path={path} element={<Screen page={page} />} />
      ))}
      <Route path="*" element={<Screen />} />
    </Routes>
  );
}
