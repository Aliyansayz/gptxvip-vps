import React from 'react';
import FallbackRoleActivity, { ActivityComponentProps } from './activities/FallbackRoleActivity';

// 1. SEO Agentic Analyst (Days 1..15)
import SerpIntentAuditActivity from './activities/seo/SerpIntentAuditActivity';
import SchemaGraphExtractionActivity from './activities/seo/SchemaGraphExtractionActivity';
import InternalLinkPageRankActivity from './activities/seo/InternalLinkPageRankActivity';
import CoreWebVitalsHydrationActivity from './activities/seo/CoreWebVitalsHydrationActivity';
import ContentOptimizationAgentActivity from './activities/seo/ContentOptimizationAgentActivity';
import LocalSearchCoverageActivity from './activities/seo/LocalSearchCoverageActivity';
import SearchRevenueRefreshActivity from './activities/seo/SearchRevenueRefreshActivity';
import CrawlBudgetLogAnalysisActivity from './activities/seo/CrawlBudgetLogAnalysisActivity';
import ProgrammaticSeoQualityGateActivity from './activities/seo/ProgrammaticSeoQualityGateActivity';
import TopicalAuthorityCannibalizationActivity from './activities/seo/TopicalAuthorityCannibalizationActivity';
import EeatAuthorityDigitalPrActivity from './activities/seo/EeatAuthorityDigitalPrActivity';
import AiSearchGeoCitationActivity from './activities/seo/AiSearchGeoCitationActivity';
import InternationalHreflangActivity from './activities/seo/InternationalHreflangActivity';
import SerpCtrExperimentActivity from './activities/seo/SerpCtrExperimentActivity';
import SiteMigrationForensicsActivity from './activities/seo/SiteMigrationForensicsActivity';

// 1b. SMM (Social Media Marketing) Analyst (Days 1..5)
import HookRetentionAuditActivity from './activities/smm/HookRetentionAuditActivity';
import CreativeFatigueMonitorActivity from './activities/smm/CreativeFatigueMonitorActivity';
import AudienceOverlapGraphActivity from './activities/smm/AudienceOverlapGraphActivity';
import SocialListeningTriageActivity from './activities/smm/SocialListeningTriageActivity';
import AttributionIncrementalityActivity from './activities/smm/AttributionIncrementalityActivity';

// 1c. LLM/Web Security Engineer (Days 1..5)
import IndirectPromptInjectionActivity from './activities/security/IndirectPromptInjectionActivity';
import SsrfToolEgressActivity from './activities/security/SsrfToolEgressActivity';
import LlmOutputXssCspActivity from './activities/security/LlmOutputXssCspActivity';
import ConfusedDeputyAuthActivity from './activities/security/ConfusedDeputyAuthActivity';
import TokenSpongeRateLimitActivity from './activities/security/TokenSpongeRateLimitActivity';

// 2. Agentic Accountant (Days 1..5)
import DoubleEntryReconciliationActivity from './activities/accountant/DoubleEntryReconciliationActivity';
import BenfordFraudScanActivity from './activities/accountant/BenfordFraudScanActivity';
import TaxNexusComplianceActivity from './activities/accountant/TaxNexusComplianceActivity';
import DecimalPrecisionAuditActivity from './activities/accountant/DecimalPrecisionAuditActivity';
import CashFlowRunwayForecastActivity from './activities/accountant/CashFlowRunwayForecastActivity';

// 3. Agentic Commerce Analyst (Days 1..5)
import PriceElasticityScraperActivity from './activities/commerce/PriceElasticityScraperActivity';
import InventoryRaceConditionActivity from './activities/commerce/InventoryRaceConditionActivity';
import CartAbandonmentAgentActivity from './activities/commerce/CartAbandonmentAgentActivity';
import ReviewSentimentFraudActivity from './activities/commerce/ReviewSentimentFraudActivity';
import CrossBorderSurchargeActivity from './activities/commerce/CrossBorderSurchargeActivity';

// 4. Agentic Recommendation System Analyst (Days 1..5)
import VectorCosineAuditActivity from './activities/recommendation/VectorCosineAuditActivity';
import TwoTowerRetrievalHnswActivity from './activities/recommendation/TwoTowerRetrievalHnswActivity';
import CrossEncoderRerankerActivity from './activities/recommendation/CrossEncoderRerankerActivity';
import ColdStartMemorySynthesisActivity from './activities/recommendation/ColdStartMemorySynthesisActivity';
import FilterBubbleMitigationActivity from './activities/recommendation/FilterBubbleMitigationActivity';

// 5. Data Preprocessing Agentic Specialist (Days 1..5)
import MissingValueImputationActivity from './activities/preprocessing/MissingValueImputationActivity';
import SchemaDriftGuardrailsActivity from './activities/preprocessing/SchemaDriftGuardrailsActivity';
import OutlierZscoreIqrScrubActivity from './activities/preprocessing/OutlierZscoreIqrScrubActivity';
import TargetEncodingLeakageActivity from './activities/preprocessing/TargetEncodingLeakageActivity';
import PolarsArrowPipelineDagActivity from './activities/preprocessing/PolarsArrowPipelineDagActivity';

// 6. Data Visualization Agentic Specialist (Days 1..5)
import ColorContrastA11yActivity from './activities/visualization/ColorContrastA11yActivity';
import HierarchicalSankeyActivity from './activities/visualization/HierarchicalSankeyActivity';
import WebGlHeatmapStreamActivity from './activities/visualization/WebGlHeatmapStreamActivity';
import AutomatedEdaCritiqueActivity from './activities/visualization/AutomatedEdaCritiqueActivity';
import ShapWaterfallExplainabilityActivity from './activities/visualization/ShapWaterfallExplainabilityActivity';

// 7. UI/UX Agentic Specialist (Days 1..6)
import AccessibilityAuditActivity from './activities/uiux/AccessibilityAuditActivity';
import NavigationDepthActivity from './activities/uiux/NavigationDepthActivity';
import OnboardingFunnelActivity from './activities/uiux/OnboardingFunnelActivity';
import LayoutHierarchyActivity from './activities/uiux/LayoutHierarchyActivity';
import InteractionLatencyActivity from './activities/uiux/InteractionLatencyActivity';
import DesignTokenDriftActivity from './activities/uiux/DesignTokenDriftActivity';

export type { ActivityComponentProps };

/**
 * Master Registry mapping every chapter's `labComponentId` to a dedicated
 * interactive component. FallbackRoleActivity serves as the safe fallback for
 * any unmapped activity.
 *
 * Component IDs are derived from the chapter topic, so a registry key must
 * match `<roleDomain>-day<N>-<slugified chapter_title>` exactly. The
 * `roleRegistrations` test asserts every registered chapter resolves here.
 */
export const agenticRolesRegistry: Record<string, React.ComponentType<ActivityComponentProps>> = {
  // 1. SEO Agentic Analyst (Days 1..15)
  'seo-day1-serp-intent': SerpIntentAuditActivity,
  'seo-day2-schema-graph': SchemaGraphExtractionActivity,
  'seo-day3-link-graph': InternalLinkPageRankActivity,
  'seo-day4-web-vitals': CoreWebVitalsHydrationActivity,
  'seo-day5-content-optimizer': ContentOptimizationAgentActivity,
  'seo-day6-local-search-demand-and-branch-coverage': LocalSearchCoverageActivity,
  'seo-day7-search-revenue-attribution-and-content-refresh': SearchRevenueRefreshActivity,
  'seo-day8-crawl-budget-log-analysis': CrawlBudgetLogAnalysisActivity,
  'seo-day9-programmatic-seo-architecture': ProgrammaticSeoQualityGateActivity,
  'seo-day10-topical-authority-hub-spoke': TopicalAuthorityCannibalizationActivity,
  'seo-day11-eeat-authority-digital-pr': EeatAuthorityDigitalPrActivity,
  'seo-day12-ai-search-geo-optimization': AiSearchGeoCitationActivity,
  'seo-day13-international-hreflang-seo': InternationalHreflangActivity,
  'seo-day14-serp-ctr-experiments': SerpCtrExperimentActivity,
  'seo-day15-site-migration-core-update-recovery': SiteMigrationForensicsActivity,

  // 1b. SMM (Social Media Marketing) Analyst (Days 1..5)
  'smm-day1-hook-retention': HookRetentionAuditActivity,
  'smm-day2-creative-fatigue': CreativeFatigueMonitorActivity,
  'smm-day3-audience-overlap': AudienceOverlapGraphActivity,
  'smm-day4-social-listening': SocialListeningTriageActivity,
  'smm-day5-attribution-lift': AttributionIncrementalityActivity,

  // 1c. LLM/Web Security Engineer (Days 1..5)
  'security-day1-indirect-prompt-injection': IndirectPromptInjectionActivity,
  'security-day2-ssrf-tool-egress': SsrfToolEgressActivity,
  'security-day3-llm-output-xss-csp': LlmOutputXssCspActivity,
  'security-day4-mcp-oauth-confused-deputy': ConfusedDeputyAuthActivity,
  'security-day5-dos-token-sponge-rate-limiting': TokenSpongeRateLimitActivity,

  // 2. Agentic Accountant (Days 1..5)
  'accountant-day1-ledger-reconciliation': DoubleEntryReconciliationActivity,
  'accountant-day2-benford-fraud': BenfordFraudScanActivity,
  'accountant-day3-tax-nexus': TaxNexusComplianceActivity,
  'accountant-day4-decimal-precision': DecimalPrecisionAuditActivity,
  'accountant-day5-cashflow-forecast': CashFlowRunwayForecastActivity,

  // 3. Agentic Commerce Analyst (Days 1..5)
  'commerce-day1-price-elasticity': PriceElasticityScraperActivity,
  'commerce-day2-inventory-race-condition': InventoryRaceConditionActivity,
  'commerce-day3-cart-abandonment': CartAbandonmentAgentActivity,
  'commerce-day4-review-fraud': ReviewSentimentFraudActivity,
  'commerce-day5-cross-border-logistics': CrossBorderSurchargeActivity,

  // 4. Agentic Recommendation System Analyst (Days 1..5)
  'recommendation-day1-vector-cosine': VectorCosineAuditActivity,
  'recommendation-day2-two-tower-hnsw': TwoTowerRetrievalHnswActivity,
  'recommendation-day3-cross-encoder-reranker': CrossEncoderRerankerActivity,
  'recommendation-day4-cold-start-memory': ColdStartMemorySynthesisActivity,
  'recommendation-day5-filter-bubble-mitigation': FilterBubbleMitigationActivity,

  // 5. Data Preprocessing Agentic Specialist (Days 1..5)
  'preprocessing-day1-missing-values': MissingValueImputationActivity,
  'preprocessing-day2-schema-drift': SchemaDriftGuardrailsActivity,
  'preprocessing-day3-outlier-scrubbing': OutlierZscoreIqrScrubActivity,
  'preprocessing-day4-target-encoding': TargetEncodingLeakageActivity,
  'preprocessing-day5-polars-arrow-dag': PolarsArrowPipelineDagActivity,

  // 6. Data Visualization Agentic Specialist (Days 1..5)
  'visualization-day1-color-contrast': ColorContrastA11yActivity,
  'visualization-day2-hierarchical-sankey': HierarchicalSankeyActivity,
  'visualization-day3-webgl-heatmaps': WebGlHeatmapStreamActivity,
  'visualization-day4-eda-chart-critique': AutomatedEdaCritiqueActivity,
  'visualization-day5-shap-waterfall': ShapWaterfallExplainabilityActivity,

  // 7. UI/UX Agentic Specialist (Days 1..6)
  'uiux-day1-accessibility-audit-across-contrast-semantics-and-focus-order': AccessibilityAuditActivity,
  'uiux-day2-information-architecture-and-navigation-depth': NavigationDepthActivity,
  'uiux-day3-onboarding-funnel-and-activation-drop-off': OnboardingFunnelActivity,
  'uiux-day4-layout-density-and-visual-hierarchy-review': LayoutHierarchyActivity,
  'uiux-day5-interaction-latency-and-perceived-performance-budget': InteractionLatencyActivity,
  'uiux-day6-design-token-drift-and-component-consistency': DesignTokenDriftActivity,
};

export default agenticRolesRegistry;
