import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { smartNavigate, getAppRoot, getCanonicalGuidePath } from "./utils/navigation";
import "./index.css";
import { BrowserRouter } from "react-router";

const App = lazy(() => import("./App.tsx"));
const AdminDashboardApp = lazy(() =>
  import("./admin/AdminDashboardApp").then((module) => ({
    default: module.AdminDashboardApp,
  })),
);
const BlogApp = lazy(() =>
  import("./blog/BlogApp").then((module) => ({
    default: module.BlogApp,
  })),
);
const BlogsView = lazy(() =>
  import("./devLushArea/agentDevRootComponents/BlogsView").then((module) => ({
    default: module.BlogsView,
  })),
);
const PromptCatalogApp = lazy(() =>
  import("./catalog/PromptCatalogApp").then((module) => ({
    default: module.PromptCatalogApp,
  })),
);
const DesignSystemBoard = lazy(() => import("../ui_docs/DesignSystemBoard"));
const AlternateLandingPage = lazy(
  () => import("./alternateLandingPage/AlternateLandingPage"),
);
const GuideApp = lazy(() => import("../guide/App"));
const LegalComplianceHubApp = lazy(() =>
  import("./legal/LegalComplianceHubApp").then((module) => ({
    default: module.LegalComplianceHubApp,
  })),
);

const RouteLoading = ({ dark = false }: { dark?: boolean }) => (
  <div
    className={`flex min-h-screen w-full items-center justify-center text-sm font-semibold ${dark ? "bg-[#07080a] text-neutral-400" : "bg-white text-slate-500"}`}
  >
    {dark ? "Loading Basalt…" : "Loading workspace…"}
  </div>
);

// Expose navigation utility globally
(window as any).smartNavigate = smartNavigate;
(window as any).getAppRoot = getAppRoot;

let path = window.location.pathname;

// Resolve public aliases and former HTML URLs before choosing the application root.
const canonicalGuidePath = getCanonicalGuidePath(path);
if (canonicalGuidePath !== path) {
  path = canonicalGuidePath;
  window.history.replaceState(window.history.state, "", `${path}${window.location.search}${window.location.hash}`);
}

const appRoot = getAppRoot(path);

if (appRoot === "/admin") {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Suspense fallback={<RouteLoading dark />}>
        <AdminDashboardApp />
      </Suspense>
    </StrictMode>,
  );
} else if (appRoot === "/blog") {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Suspense fallback={<RouteLoading />}>
        <BlogApp />
      </Suspense>
    </StrictMode>,
  );
} else if (appRoot === "/catalog") {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Suspense fallback={<RouteLoading />}>
        <PromptCatalogApp />
      </Suspense>
    </StrictMode>,
  );
} else if (appRoot === "/legal") {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Suspense fallback={<RouteLoading dark />}>
        <LegalComplianceHubApp />
      </Suspense>
    </StrictMode>,
  );
} else if (appRoot === "/guide") {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Suspense fallback={<RouteLoading />}>
        <BrowserRouter basename="/guide">
          <GuideApp />
        </BrowserRouter>
      </Suspense>
    </StrictMode>,
  );
} else if (appRoot === "/blogs") {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Suspense fallback={<RouteLoading />}>
        <BlogsView />
      </Suspense>
    </StrictMode>,
  );
} else if (appRoot === "/alternate-landing") {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Suspense fallback={<RouteLoading dark />}>
        <AlternateLandingPage />
      </Suspense>
    </StrictMode>,
  );
} else if (path === "/ui-ux" || path.startsWith("/ui-ux/")) {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Suspense fallback={<RouteLoading />}>
        <DesignSystemBoard />
      </Suspense>
    </StrictMode>,
  );
} else {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Suspense fallback={<RouteLoading />}>
        <App />
      </Suspense>
    </StrictMode>,
  );
}
