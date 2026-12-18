import React, { useState, useEffect, lazy, Suspense } from "react";
import { MainLayout } from "./layouts/MainLayout";
import { CODE_CONCEPT_CATEGORIES } from "./constants/codeConcepts";

// Lazy loading to improve Core Web Vitals (FCP, LCP, TBT, Speed Index)
const CodeConceptsView = lazy(() => import("./codeConcepts").then(module => ({ default: module.CodeConceptsView })));
const RoadmapContainer = lazy(() => import("./roadmapArea/roadmapView/RoadmapContainer"));
const RootHomePage = lazy(() => import("./rootHomePage/RootHomePage").then(module => ({ default: module.RootHomePage })));
const ContactPage = lazy(() => import("./rootHomePage/ContactPage").then(module => ({ default: module.ContactPage })));
const AgentAreaArticlePage = lazy(() => import("./AgentArea/pages/ArticlePage").then(module => ({ default: module.AgentAreaArticlePage })));
const AgentWorkspacePage = lazy(() => import("./rootHomePage/AgentWorkspacePage").then(module => ({ default: module.AgentWorkspacePage })));
const UseCasesPage = lazy(() => import("./resources/usecases/UseCasesPage").then(module => ({ default: module.UseCasesPage })));

import { Toaster } from 'sonner';
import { GdprConsentBanner } from "./legal/GdprConsentBanner";

type ActiveTabType =
  | "root-home"
  | "contact"
  | "home"
  | "trade-type"
  | "overview"
  | "map"
  | "cointegration"
  | "key-terms"
  | "code-concepts"
  | "trading-tools"
  | "archive-tools"
  | "profile"
  | "dev-labs-workspace"
  | "roadmap-workspace"
  | "core-concepts"
  | "math-primer"
  | "agent-area"
  | "agent-workspace"
  | "usecases";

const learningTabs = ["code-concepts", "core-concepts", "math-primer"] as const;

function readAppRoute(pathname: string) {
  const segments = pathname.split("/").filter(Boolean);
  const prefix = segments[0];
  const category = segments[1] || "general";
  const knownCategory = (category === "favorites" || CODE_CONCEPT_CATEGORIES.some((item) => item.id === category))
    ? category
    : "general";

  if (prefix === "contact" && segments.length === 1) return { tab: "contact" as ActiveTabType, category: knownCategory, activity: undefined, subTab: "" };
  if (prefix === "core_concepts") return { tab: "core-concepts" as ActiveTabType, category: knownCategory, activity: segments[2], subTab: "" };
  if (prefix === "math_primer") return { tab: "math-primer" as ActiveTabType, category: knownCategory, activity: segments[2], subTab: "" };
  if (prefix === "code_concepts") return { tab: "code-concepts" as ActiveTabType, category: knownCategory, activity: segments[2], subTab: "" };
  if (prefix === "roadmap") return { tab: "roadmap-workspace" as ActiveTabType, category: knownCategory, activity: undefined, subTab: "" };
  if (prefix === "agent-area") return { tab: "agent-area" as ActiveTabType, category: knownCategory, activity: segments[1], subTab: "" };
  if (prefix === "workspace" || prefix === "agent-workspace") return { tab: "agent-workspace" as ActiveTabType, category: knownCategory, activity: segments[1], subTab: segments[1] || "" };
  if (prefix === "resources" || prefix === "usecases" || prefix === "case-studies") {
    const slug = (prefix === "resources" && segments[1] === "usecases") ? segments[2] : segments[1];
    return { tab: "usecases" as ActiveTabType, category: knownCategory, activity: slug, subTab: slug || "" };
  }

  return {
    tab: "root-home" as ActiveTabType,
    category: knownCategory,
    activity: undefined,
    subTab: "",
  };
}

interface AppProps {
  initialTab?: ActiveTabType;
}

export default function App({ initialTab }: AppProps = {}) {
  const initialRoute = readAppRoute(window.location.pathname);
  const [activeTab, setActiveTabState] = useState<ActiveTabType>(initialTab || initialRoute.tab);
  const [activeSubTab, setActiveSubTab] = useState<string>(initialRoute.subTab);
  const [activeCodeCategory, setActiveCodeCategoryState] = useState<string>(initialRoute.category);
  const [showUI, setShowUI] = useState(true);
  const [initialDeepLinkActivity, setInitialDeepLinkActivity] = useState<string | undefined>(initialRoute.activity);

  const pathForTab = (tab: ActiveTabType, subTab = "") => {
    if (tab === "root-home") return "/";
    if (tab === "contact") return "/contact";
    if (tab === "roadmap-workspace") return "/roadmap";
    if (tab === "dev-labs-workspace") return "/catalog";
    if (tab === "agent-area") return "/agent-area";
    if (tab === "agent-workspace") return subTab ? `/workspace/${encodeURIComponent(subTab)}` : "/workspace";
    if (tab === "usecases") return subTab ? `/resources/usecases/${encodeURIComponent(subTab)}` : "/resources/usecases";
    if (tab === "core-concepts") return `/core_concepts/${activeCodeCategory}`;
    if (tab === "math-primer") return `/math_primer/${activeCodeCategory}`;
    if (tab === "code-concepts") return `/code_concepts/${activeCodeCategory}`;
    return "/";
  };

  const navigateTab = (tab: ActiveTabType, subTab = "") => {
    if (tab === "dev-labs-workspace") {
      window.location.assign("/catalog");
      return;
    }
    if (tab === "agent-workspace") {
      const path = subTab ? `/workspace/${encodeURIComponent(subTab)}` : "/workspace";
      setActiveTabState(tab);
      setActiveSubTab(subTab);
      setInitialDeepLinkActivity(subTab || undefined);
      if (window.location.pathname !== path) window.history.pushState({}, "", path);
      return;
    }
    if (tab === "usecases") {
      const path = subTab ? `/resources/usecases/${encodeURIComponent(subTab)}` : "/resources/usecases";
      setActiveTabState(tab);
      setActiveSubTab(subTab);
      setInitialDeepLinkActivity(subTab || undefined);
      if (window.location.pathname !== path) window.history.pushState({}, "", path);
      return;
    }
    if (tab === "agent-area") {
      const path = "/agent-area";
      setActiveTabState(tab);
      setActiveSubTab("");
      if (window.location.pathname !== path) window.history.pushState({}, "", path);
      return;
    }
    setActiveTabState(tab);
    setActiveSubTab(subTab);
    const path = pathForTab(tab, subTab);
    if (window.location.pathname !== path) window.history.pushState({}, "", path);
  };

  const navigateCodeConcepts = (category = "general") => {
    setActiveTabState("code-concepts");
    setActiveSubTab("");
    setActiveCodeCategoryState(category);
    const path = `/code_concepts/${category}`;
    if (window.location.pathname !== path) window.history.pushState({}, "", path);
  };

  const setActiveCodeCategory = (category: string) => {
    setActiveCodeCategoryState(category);
    setActiveSubTab("");
    const nextTab = category === "search" || activeCodeCategory === "search"
      ? "code-concepts"
      : activeTab;
    if (nextTab !== activeTab) setActiveTabState(nextTab);
    if (!learningTabs.includes(nextTab as (typeof learningTabs)[number])) return;
    const prefix = nextTab === "math-primer" ? "/math_primer" : nextTab === "code-concepts" ? "/code_concepts" : "/core_concepts";
    const path = `${prefix}/${category}`;
    if (window.location.pathname !== path) {
      window.history.pushState(category === "search" ? { codeConceptSearch: true } : {}, "", path);
    }
  };

  const exitCodeConceptSearch = () => {
    const historyState = window.history.state;
    if (historyState && typeof historyState === "object" && historyState.codeConceptSearch === true) {
      window.history.back();
      return;
    }

    const tab = learningTabs.includes(activeTab as (typeof learningTabs)[number]) ? activeTab : "code-concepts";
    const prefix = tab === "math-primer" ? "/math_primer" : tab === "core-concepts" ? "/core_concepts" : "/code_concepts";
    setActiveTabState(tab);
    setActiveSubTab("");
    setActiveCodeCategoryState("general");
    window.history.replaceState({}, "", `${prefix}/general`);
  };

  useEffect(() => {
    const synchronizeRoute = () => {
      const currentPath = window.location.pathname;
      const route = readAppRoute(currentPath);
      if (route.tab === "root-home" && currentPath !== "/") {
        window.history.replaceState({}, "", `/${window.location.search}${window.location.hash}`);
      }
      setActiveTabState(route.tab);
      setActiveSubTab(route.subTab);
      setActiveCodeCategoryState(route.category);
      setInitialDeepLinkActivity(route.activity);
      setShowUI(true);
    };
    synchronizeRoute();
    window.addEventListener("popstate", synchronizeRoute);
    return () => {
      window.removeEventListener("popstate", synchronizeRoute);
    };
  }, []);

  return (
    <>
      <Toaster position="top-center" />
      {activeTab === "root-home" ? (
        <Suspense fallback={<div className="h-screen w-full flex items-center justify-center text-zinc-500">Loading GPTX.VIP...</div>}>
          <RootHomePage 
            onNavigateFinhub={() => {
              navigateTab("home");
            }}
            onNavigateCodeConcepts={() => navigateCodeConcepts()}
            onNavigateAlgoTrading={() => navigateCodeConcepts("algo_trading")}
            onNavigateDevLush={() => {
              window.location.assign('/agents');
            }}
            onNavigateBlogs={() => {
              window.location.assign('/blogs');
            }}
            onNavigateContact={() => navigateTab("contact")}
            onNavigateAgentWorkspace={() => navigateTab("agent-workspace")}
          />
        </Suspense>
      ) : activeTab === "contact" ? (
        <Suspense fallback={<div className="h-screen w-full flex items-center justify-center text-zinc-500">Loading contact form...</div>}>
          <ContactPage
            onNavigateFinhub={() => navigateTab("home")}
            onNavigateCodeConcepts={() => navigateCodeConcepts()}
            onNavigateBlogs={() => window.location.assign('/blogs')}
            onNavigateContact={() => navigateTab("contact")}
            onNavigateAgentWorkspace={() => navigateTab("agent-workspace")}
          />
        </Suspense>
      ) : activeTab === "agent-workspace" ? (
        <Suspense fallback={<div className="h-screen w-full flex items-center justify-center text-zinc-500">Loading Agent Workspace...</div>}>
          <AgentWorkspacePage
            initialView={initialDeepLinkActivity}
            onNavigateHome={() => navigateTab("root-home")}
            onNavigateFinhub={() => navigateTab("home")}
            onNavigateCodeConcepts={() => navigateCodeConcepts()}
            onNavigateAgents={() => window.location.assign('/agents')}
            onNavigateProjectSurfaces={() => window.location.assign('/agents/templates')}
            onNavigateBlogs={() => window.location.assign('/blogs')}
            onNavigateContact={() => navigateTab("contact")}
          />
        </Suspense>
      ) : activeTab === "usecases" ? (
        <Suspense fallback={<div className="h-screen w-full flex items-center justify-center text-zinc-500">Loading Case Studies...</div>}>
          <UseCasesPage
            initialSlug={initialDeepLinkActivity}
            onNavigateHome={() => navigateTab("root-home")}
            onNavigateFinhub={() => navigateTab("home")}
            onNavigateCodeConcepts={() => navigateCodeConcepts()}
            onNavigateAgents={() => window.location.assign('/agents')}
            onNavigateDevLush={() => window.location.assign('/agents')}
            onNavigateAgentWorkspace={() => navigateTab("agent-workspace")}
            onNavigateProjectSurfaces={() => window.location.assign('/agents/templates')}
            onNavigateBlogs={() => window.location.assign('/blogs')}
            onNavigateContact={() => navigateTab("contact")}
          />
        </Suspense>
      ) : activeTab === "roadmap-workspace" ? (
        <Suspense fallback={<div className="h-screen w-full flex items-center justify-center text-zinc-500">Loading Roadmap...</div>}>
          <RoadmapContainer onExit={() => {
            navigateTab("root-home");
          }} />
        </Suspense>
      ) : (
        <MainLayout
          activeTab={activeTab}
          activeSubTab={activeSubTab}
          setActiveTab={navigateTab}
          setActiveSubTab={setActiveSubTab}
          activeCodeCategory={activeCodeCategory}
          setActiveCodeCategory={setActiveCodeCategory}
          showUI={showUI}
          onExit={() => {
            navigateTab("root-home");
          }}
          onNavigateDevLush={() => {
            navigateTab("dev-labs-workspace");
          }}
        >
          <Suspense fallback={<div className="h-full w-full flex items-center justify-center text-zinc-500">Loading...</div>}>
            {(activeTab === "code-concepts" || activeTab === "core-concepts" || activeTab === "math-primer") && (
              <CodeConceptsView 
                courseMode={activeTab}
                activeCategory={activeCodeCategory as any} 
                setActiveCategory={setActiveCodeCategory as any}
                onToggleUI={setShowUI}
                onExitSearch={() => {
                  exitCodeConceptSearch();
                }}
                initialActivityId={initialDeepLinkActivity}
              />
            )}
            {activeTab === "agent-area" && (
              <AgentAreaArticlePage />
            )}
          </Suspense>
        </MainLayout>
      )}
      <GdprConsentBanner onOpenLegalPage={(p) => window.location.assign(`/${p}`)} />
    </>
  );
}
