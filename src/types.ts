export type FacetId =
  | 'beverage'
  | 'cuisine'
  | 'dietary'
  | 'dish'
  | 'flavor'
  | 'ingredient'
  | 'menu-format';

export interface RawTaxonomyNode {
  id: string;
  name: string;
  facet: FacetId;
  parent: string | null;
  x: number;
  y: number;
}

export interface TaxonomyNode extends RawTaxonomyNode {
  depth: number;
  children: string[];
  ancestors: string[]; // ordered immediate parent -> root
}

export type CountryCode =
  | 'GB'
  | 'IE'
  | 'FR'
  | 'DE'
  | 'AT'
  | 'CH'
  | 'ES'
  | 'PT'
  | 'IT'
  | 'BE'
  | 'NL'
  | 'DK'
  | 'SE'
  | 'AU'
  | 'NZ'
  | 'US'
  | 'CA';

export type MenuPart = 'starter' | 'main' | 'side' | 'dessert' | 'beverage';
export type DayPart = 'breakfast' | 'lunch' | 'dinner' | 'all_day' | 'undetermined';
export type SpecialtyCategory =
  | 'seasonal'
  | 'brunch'
  | 'kids'
  | 'wine'
  | 'spirits_and_cocktails'
  | 'beers'
  | 'happy_hour'
  | 'cheeses'
  | 'catering'
  | 'undetermined';

export interface MenuItemInput {
  id?: string;
  restaurant?: string;
  country: CountryCode;
  section: string;
  name: string;
  description: string;
  price?: string;
  dietaryFlags?: string[];
  sourceTag?: 'european-blog' | 'homonym' | 'ancestor-trap' | 'custom';
}

export type CacheKeyMode = 'naive_text' | 'context_keyed';
export type AncestorMode = 'raw' | 'guarded';
export type RetrievalMode = 'hybrid' | 'bm25_only' | 'vector_only';
export type RulebookMode = 'full_sme' | 'baseline';

export interface PipelineConfig {
  cacheMode: CacheKeyMode;
  ancestorMode: AncestorMode;
  retrievalMode: RetrievalMode;
  hybridAlpha: number; // 0 = pure BM25, 1 = pure semantic vector
  rulebookMode: RulebookMode;
  topK: number;
}

export interface SmeRule {
  id: string;
  title: string;
  countries: CountryCode[] | ['*'];
  matchText?: string; // regex source on name+description
  matchSection?: string; // regex source on section
  excludeSection?: string;
  enabled: boolean;
  isCustom?: boolean;
  rationale: string;
  effects: {
    menuPart?: MenuPart;
    itemType?: string;
    dayPart?: DayPart;
    specialty?: SpecialtyCategory;
    boostTags?: string[];
    blockTags?: string[];
  };
}

export interface PropagationGuardRule {
  id: string;
  leafId: string;
  blockedAncestorIds: string[];
  condition: 'always' | 'non_meat_context' | 'savory_section' | 'dairy_free_context';
  severity: 'contradiction' | 'conditional';
  summary: string;
  explanation: string;
  enabled: boolean;
}

export interface RetrievalCandidate {
  nodeId: string;
  name: string;
  facet: FacetId;
  bm25Score: number;
  semanticScore: number;
  fusedScore: number;
  kept: boolean;
  judgeReason: string;
  matchedTerms: string[];
}

export interface PropagationStep {
  leafId: string;
  ancestorId: string;
  status: 'added' | 'blocked_by_guard' | 'contradiction_warning';
  guardId?: string;
  reason: string;
}

export interface CacheLookupResult {
  key: string;
  hit: boolean;
  poisoned: boolean;
  poisonedFrom?: {
    country: CountryCode;
    section: string;
    name: string;
  };
}

export interface ClassificationFields {
  menuPart: MenuPart;
  itemType: string;
  dayPart: DayPart;
  specialty: SpecialtyCategory;
}

export interface PipelineTrace {
  input: MenuItemInput;
  config: PipelineConfig;
  rulebookHash: string;
  cache: CacheLookupResult;
  fields: ClassificationFields;
  matchedRules: { id: string; title: string; rationale: string }[];
  candidates: RetrievalCandidate[];
  keptLeafTags: string[];
  propagatedAncestors: string[];
  blockedAncestors: { leafId: string; ancestorId: string; reason: string }[];
  finalTags: string[];
  contradictions: string[];
  propagationSteps: PropagationStep[];
  projectedPoint: { x: number; y: number } | null;
  telemetry: {
    llmCalls: number;
    llmCallsSavedByCache: number;
    estimatedLatencyMs: number;
    estimatedTokens: number;
  };
}

export interface AuditContradiction {
  id: string;
  leafId: string;
  leafName: string;
  facet: FacetId;
  ancestorChain: string[];
  conflictingAncestorId: string;
  conflictingAncestorName: string;
  severity: 'always' | 'conditional';
  embeddingDistance: number;
  summary: string;
  exampleItem: MenuItemInput;
}

export interface ParentChildDistance {
  childId: string;
  childName: string;
  parentId: string;
  parentName: string;
  facet: FacetId;
  distance: number;
}

export interface TaxonomyAuditReport {
  totalNodes: number;
  facetCounts: Record<FacetId, number>;
  maxDepth: number;
  orphanCount: number;
  crossFacetParentCount: number;
  contradictions: AuditContradiction[];
  asymmetries: { title: string; detail: string }[];
  farthestPairs: ParentChildDistance[];
  verifiedClusters: { label: string; nodes: string[]; avgPairwiseDistance: number }[];
}

export type EvalSuiteId =
  | 'european_menus'
  | 'contextual_homonyms'
  | 'cache_collisions'
  | 'ancestor_guards'
  | 'hybrid_recall';

export interface EvalCase {
  id: string;
  suite: EvalSuiteId;
  title: string;
  input: MenuItemInput;
  primeCacheWith?: MenuItemInput; // for cache collision tests
  expected: {
    menuPart?: MenuPart;
    itemType?: string;
    mustIncludeTags?: string[];
    mustExcludeTags?: string[];
    mustAvoidPoisonedCache?: boolean;
  };
}

export interface EvalCaseResult {
  evalCase: EvalCase;
  passed: boolean;
  failures: string[];
  trace: PipelineTrace;
}

export interface EvalSuiteSummary {
  suite: EvalSuiteId;
  label: string;
  passed: number;
  total: number;
  passRate: number;
}

export interface EvalRunReport {
  config: PipelineConfig;
  rulebookHash: string;
  totalPassed: number;
  totalCases: number;
  passRate: number;
  suites: EvalSuiteSummary[];
  results: EvalCaseResult[];
  durationMs: number;
}
