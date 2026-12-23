import { TAXONOMY_BY_ID } from '../data/taxonomy';
import { computeRulebookHash } from './rulebook';
import { normalizeText, runHybridRetrieval } from './retrieval';
import type {
  ClassificationFields,
  CountryCode,
  DayPart,
  MenuItemInput,
  MenuPart,
  PipelineConfig,
  PipelineTrace,
  PropagationGuardRule,
  PropagationStep,
  SmeRule,
  SpecialtyCategory,
} from '../types';

export interface CachedClassification {
  key: string;
  origin: {
    country: CountryCode;
    section: string;
    name: string;
  };
  fields: ClassificationFields;
  keptLeafTags: string[];
  propagatedAncestors: string[];
  blockedAncestors: { leafId: string; ancestorId: string; reason: string }[];
  finalTags: string[];
  contradictions: string[];
  projectedPoint: { x: number; y: number } | null;
}

export class ClassificationCacheStore {
  private entries = new Map<string, CachedClassification>();

  buildKey(
    input: MenuItemInput,
    mode: PipelineConfig['cacheMode'],
    rulebookHash: string,
  ): string {
    const itemNorm = normalizeText(input.name);
    if (mode === 'naive_text') {
      return `text::${itemNorm}`;
    }
    const sectionNorm = normalizeText(input.section) || 'none';
    return `ctx::${input.country}|${sectionNorm}|${itemNorm}|${rulebookHash}`;
  }

  get(key: string): CachedClassification | undefined {
    return this.entries.get(key);
  }

  set(entry: CachedClassification): void {
    this.entries.set(entry.key, entry);
  }

  list(): CachedClassification[] {
    return [...this.entries.values()];
  }

  clear(): void {
    this.entries.clear();
  }
}

export const DEFAULT_PIPELINE_CONFIG: PipelineConfig = {
  cacheMode: 'context_keyed',
  ancestorMode: 'guarded',
  retrievalMode: 'hybrid',
  hybridAlpha: 0.55,
  rulebookMode: 'full_sme',
  topK: 10,
};

export const BASELINE_PIPELINE_CONFIG: PipelineConfig = {
  cacheMode: 'naive_text',
  ancestorMode: 'raw',
  retrievalMode: 'bm25_only',
  hybridAlpha: 0,
  rulebookMode: 'baseline',
  topK: 10,
};

function matchesSmeRule(rule: SmeRule, input: MenuItemInput): boolean {
  if (!rule.enabled) return false;
  const countryMatch =
    rule.countries.includes('*' as never) ||
    (rule.countries as CountryCode[]).includes(input.country);
  if (!countryMatch) return false;

  const textNorm = normalizeText(`${input.name} ${input.description}`);
  const sectionNorm = normalizeText(input.section);

  if (rule.matchText) {
    try {
      if (!new RegExp(rule.matchText, 'i').test(textNorm)) return false;
    } catch {
      return false;
    }
  }
  if (rule.matchSection) {
    try {
      if (!new RegExp(rule.matchSection, 'i').test(sectionNorm)) return false;
    } catch {
      return false;
    }
  }
  if (rule.excludeSection) {
    try {
      if (new RegExp(rule.excludeSection, 'i').test(sectionNorm)) return false;
    } catch {
      return false;
    }
  }
  return Boolean(rule.matchText || rule.matchSection);
}

function classifyFourFields(
  input: MenuItemInput,
  matchedRules: SmeRule[],
  rulebookMode: PipelineConfig['rulebookMode'],
): ClassificationFields {
  const sec = normalizeText(input.section);
  const body = normalizeText(`${input.name} ${input.description}`);
  const full = `${sec} ${body}`;

  // 1. Menu Part (starter | main | side | dessert | beverage)
  const isFiorDiLatte = /fior di latte/.test(body);
  const hasCoffeeLatte = /\blatte\b/.test(body) && !isFiorDiLatte;
  let menuPart: MenuPart = 'main';
  if (
    /\b(cocktails?|mocktails?|drinks?|beverages?|bar|coffee|tea|wine|beer|zero-proof|alcohol-free)\b/.test(sec) ||
    hasCoffeeLatte ||
    /\b(espresso|cold brew|frappe|frappuccino|iced tea|mojito|ipa|milkshake|lemonade|soda|smoothie|g&t|non-alcoholic spirit)\b/.test(body)
  ) {
    menuPart = 'beverage';
  } else if (
    /\b(desserts?|dolci|nachspeisen|puddings?|postres?|sweet)\b/.test(sec) ||
    /\b(kaiserschmarrn|tarte aux pralines|sticky toffee|dubai chocolate|gelato|ice cream|brownie|cake)\b/.test(body)
  ) {
    menuPart = 'dessert';
  } else if (/\b(sides?|beilage|contorni|snacks?)\b/.test(sec)) {
    menuPart = 'side';
  } else if (
    /\b(starters?|appetizers?|shareables?|tapas?|raciones|antipast|salads?|soups?|vorspeisen|primeros?)\b/.test(sec) ||
    /\b(buffalo wings|soupe a l oignon|patatas bravas|croquetas|pulpo|caesar|gazpacho)\b/.test(body)
  ) {
    menuPart = 'starter';
  } else if (/\bentrees?\b/.test(sec)) {
    // Baseline naively treats "Entrée" as US main everywhere!
    menuPart = 'main';
  }

  // 2. Item Type (~100 SME item codes)
  let itemType = 'Entree / Dish';
  if (/\b(pizza|margherita|marinara|diavola|salsiccia|quattro formaggi)\b/.test(full) && menuPart !== 'beverage') {
    itemType = 'Pizza';
  } else if (/\b(mocktail|virgin)\b/.test(full)) {
    itemType = 'Mocktail';
  } else if (/\b(non-alcoholic|zero-proof|0\.0%)\b/.test(full) && /\b(ipa|beer|lager)\b/.test(full)) {
    itemType = 'Non-Alcoholic Beer';
  } else if (/\b(non-alcoholic|zero-proof)\b/.test(full) && /\b(spirit|gin|g&t|botanical)\b/.test(full)) {
    itemType = 'Non-Alcoholic Spirit';
  } else if (/\b(cocktail|margarita|mojito|negroni|spritz)\b/.test(full) && menuPart === 'beverage') {
    itemType = 'Cocktail';
  } else if (/\b(iced|cold brew|frappe)\b/.test(full) && /\b(coffee|latte|espresso)\b/.test(full)) {
    itemType = 'Iced Coffee';
  } else if (/\b(iced tea)\b/.test(full)) {
    itemType = 'Iced Tea';
  } else if (/\b(burger)\b/.test(body)) {
    itemType = 'Burger';
  } else if (/\b(wings)\b/.test(body)) {
    itemType = 'Chicken Wings';
  } else if (/\b(stir-fry|stir fry|wok)\b/.test(body)) {
    itemType = 'Stir-Fry';
  } else if (/\b(ravioli|tortellini|agnolotti)\b/.test(body)) {
    itemType = 'Filled Pasta';
  } else if (/\b(kasespatzle|spatzle)\b/.test(body)) {
    itemType = 'Noodle / Spätzle Dish';
  } else if (/\b(schnitzel)\b/.test(body)) {
    itemType = 'Cutlet / Schnitzel';
  } else if (/\b(fish & chips|fish and chips|quenelle|cod|salmon)\b/.test(body)) {
    itemType = 'Fish Dish';
  } else if (/\b(pulpo|octopus|calamares)\b/.test(body)) {
    itemType = 'Shellfish / Seafood';
  } else if (/\b(soup|soupe|suppe)\b/.test(body)) {
    itemType = 'Soup';
  } else if (/\b(salad|salade|insalata|caesar)\b/.test(body)) {
    itemType = 'Salad';
  } else if (/\b(pie)\b/.test(body)) {
    // Baseline naively labels every "Pie" as Pie (Dessert)
    itemType = 'Pie';
  } else if (/\b(tarte|tart)\b/.test(body)) {
    itemType = 'Tart / Pastry';
  } else if (/\b(steak|ribeye)\b/.test(body)) {
    itemType = 'Steak';
  } else if (/\b(andouillette|sausage)\b/.test(body)) {
    itemType = 'Sausage Dish';
  } else if (/\b(patatas bravas|frites|french fries)\b/.test(body)) {
    itemType = 'Fried Potato Side';
  } else if (/\b(chips)\b/.test(body)) {
    // Baseline naively maps "chips" to US potato crisps everywhere
    itemType = 'Potato Chips / Crisps';
  } else if (/\b(kaiserschmarrn|chocolate|affogato|sticky toffee)\b/.test(body)) {
    itemType = 'Dessert';
  }

  // 3. Day Part
  let dayPart: DayPart = 'all_day';
  if (/\b(breakfast|petit dejeuner|frühstück|morning)\b/.test(full)) dayPart = 'breakfast';
  else if (/\b(brunch)\b/.test(full)) dayPart = 'breakfast';
  else if (/\b(lunch|mittagstisch|formule midi|menu del dia|11–14|11-14)\b/.test(full)) dayPart = 'lunch';
  else if (/\b(dinner|evening|abendkarte)\b/.test(full)) dayPart = 'dinner';
  else if (menuPart === 'beverage' && !/\b(coffee|espresso|latte)\b/.test(body)) dayPart = 'undetermined';

  // 4. Specialty Category
  let specialty: SpecialtyCategory = 'undetermined';
  if (/\b(wine|wein|vin|vino|prosecco|champagne)\b/.test(full)) specialty = 'wine';
  else if (/\b(cocktail|spirit|gin|vodka|tequila|whisky|mocktail|zero-proof)\b/.test(full) && menuPart === 'beverage')
    specialty = 'spirits_and_cocktails';
  else if (/\b(beer|bier|cerveza|ipa|lager|ale|cider)\b/.test(full) && menuPart === 'beverage')
    specialty = 'beers';
  else if (/\b(happy hour|2 for £20)\b/.test(full)) specialty = 'happy_hour';
  else if (/\b(brunch)\b/.test(full)) specialty = 'brunch';
  else if (/\b(kids|kinder|children)\b/.test(full)) specialty = 'kids';
  else if (/\b(cheese board|cheese plate|formaggi)\b/.test(full)) specialty = 'cheeses';
  else if (/\b(catering|family style|for the table)\b/.test(full)) specialty = 'catering';

  // Apply SME Rulebook overrides when full_sme mode is enabled
  if (rulebookMode === 'full_sme') {
    for (const rule of matchedRules) {
      if (rule.effects.menuPart) menuPart = rule.effects.menuPart;
      if (rule.effects.itemType) itemType = rule.effects.itemType;
      if (rule.effects.dayPart) dayPart = rule.effects.dayPart;
      if (rule.effects.specialty) specialty = rule.effects.specialty;
    }
  }

  return { menuPart, itemType, dayPart, specialty };
}

function guardConditionMet(
  guard: PropagationGuardRule,
  input: MenuItemInput,
): boolean {
  const full = normalizeText(
    `${input.section} ${input.name} ${input.description} ${(input.dietaryFlags ?? []).join(' ')}`,
  );
  const body = normalizeText(`${input.name} ${input.description} ${(input.dietaryFlags ?? []).join(' ')}`);

  if (guard.condition === 'always') return true;
  if (guard.condition === 'non_meat_context') {
    const hasMeat = /\b(beef|pork|chicken|duck|lamb|veal|steak|shrimp|bacon|ham|sausage|turkey)\b/.test(body);
    const hasVegCue = /\b(vegan|vegetarian|plant-based|tofu|tempeh|broccoli|vegetable|veggie|\(v\)|\(vg\))\b/.test(full);
    return hasVegCue && !hasMeat;
  }
  if (guard.condition === 'savory_section') {
    const isSavory = /\b(pub|classic|main|dinner|lunch|grill|steak|beef|ale|meat|chicken|shepherd|cottage)\b/.test(full);
    const isSweet = /\b(dessert|dolci|pudding|apple|cherry|pecan|pumpkin|lemon|sweet|ice cream|custard)\b/.test(full);
    return isSavory && !isSweet;
  }
  if (guard.condition === 'dairy_free_context') {
    return /\b(dairy-free|vegan|oat milk|almond milk|soy milk|coconut milk)\b/.test(full);
  }
  return false;
}

export function runMenuPipeline(
  input: MenuItemInput,
  config: PipelineConfig,
  rules: SmeRule[],
  guards: PropagationGuardRule[],
  cacheStore?: ClassificationCacheStore,
): PipelineTrace {
  const activeRules = config.rulebookMode === 'full_sme' ? rules : [];
  const rulebookHash = computeRulebookHash(activeRules, config.ancestorMode === 'guarded' ? guards : []);
  const cacheKey = cacheStore
    ? cacheStore.buildKey(input, config.cacheMode, rulebookHash)
    : `${config.cacheMode}::${normalizeText(input.name)}`;

  // Stage 1: Classification Cache Lookup
  const cached = cacheStore?.get(cacheKey);
  if (cached) {
    const contextChanged =
      cached.origin.country !== input.country ||
      normalizeText(cached.origin.section) !== normalizeText(input.section);
    // Re-evaluate true context-keyed fields silently only to detect whether naive cache hit was poisoned
    const poisoned = config.cacheMode === 'naive_text' && contextChanged;

    return {
      input,
      config,
      rulebookHash,
      cache: {
        key: cacheKey,
        hit: true,
        poisoned,
        poisonedFrom: poisoned ? cached.origin : undefined,
      },
      fields: cached.fields,
      matchedRules: [],
      candidates: [],
      keptLeafTags: cached.keptLeafTags,
      propagatedAncestors: cached.propagatedAncestors,
      blockedAncestors: cached.blockedAncestors,
      finalTags: cached.finalTags,
      contradictions: poisoned
        ? [
            ...cached.contradictions,
            `Naive exact-text cache collision: reused labels from "${cached.origin.name}" (${cached.origin.country} · ${cached.origin.section}) for "${input.name}" (${input.country} · ${input.section}).`,
          ]
        : cached.contradictions,
      propagationSteps: [],
      projectedPoint: cached.projectedPoint,
      telemetry: {
        llmCalls: 0,
        llmCallsSavedByCache: 5,
        estimatedLatencyMs: 6,
        estimatedTokens: 0,
      },
    };
  }

  // Stage 2: SME Rule Matching + 4-Field Classification
  const matchedRules =
    config.rulebookMode === 'full_sme'
      ? rules.filter((r) => matchesSmeRule(r, input))
      : [];

  const fields = classifyFourFields(input, matchedRules, config.rulebookMode);

  // Stage 3: Hybrid Retrieval + Judge Verification
  const retrieval = runHybridRetrieval(input, config, matchedRules);

  // Stage 4: Ancestor Tag Propagation (Raw vs Guarded)
  const propagatedSet = new Set<string>();
  const blockedAncestors: { leafId: string; ancestorId: string; reason: string }[] = [];
  const propagationSteps: PropagationStep[] = [];
  const contradictions: string[] = [];

  for (const leafId of retrieval.keptLeafTags) {
    const leaf = TAXONOMY_BY_ID[leafId];
    if (!leaf) continue;

    for (const ancestorId of leaf.ancestors) {
      const ancestor = TAXONOMY_BY_ID[ancestorId];
      if (!ancestor) continue;

      const matchingGuard = guards.find(
        (g) =>
          g.leafId === leafId &&
          g.blockedAncestorIds.includes(ancestorId) &&
          guardConditionMet(g, input),
      );

      if (matchingGuard && config.ancestorMode === 'guarded' && matchingGuard.enabled) {
        blockedAncestors.push({
          leafId,
          ancestorId,
          reason: matchingGuard.summary,
        });
        propagationSteps.push({
          leafId,
          ancestorId,
          status: 'blocked_by_guard',
          guardId: matchingGuard.id,
          reason: matchingGuard.summary,
        });
      } else {
        propagatedSet.add(ancestorId);
        if (matchingGuard) {
          contradictions.push(
            `Contradictory ancestor propagated: ${leaf.name} -> ${ancestor.name} (${matchingGuard.summary}).`,
          );
          propagationSteps.push({
            leafId,
            ancestorId,
            status: 'contradiction_warning',
            guardId: matchingGuard.id,
            reason: matchingGuard.explanation,
          });
        } else {
          propagationSteps.push({
            leafId,
            ancestorId,
            status: 'added',
            reason: `Valid parent propagation from ${leaf.name}`,
          });
        }
      }
    }
  }

  const propagatedAncestors = [...propagatedSet].filter(
    (id) => !retrieval.keptLeafTags.includes(id),
  );
  const finalTags = Array.from(new Set([...retrieval.keptLeafTags, ...propagatedAncestors]));

  // Store in cache if provided
  if (cacheStore) {
    cacheStore.set({
      key: cacheKey,
      origin: {
        country: input.country,
        section: input.section,
        name: input.name,
      },
      fields,
      keptLeafTags: retrieval.keptLeafTags,
      propagatedAncestors,
      blockedAncestors,
      finalTags,
      contradictions,
      projectedPoint: retrieval.projectedPoint,
    });
  }

  return {
    input,
    config,
    rulebookHash,
    cache: {
      key: cacheKey,
      hit: false,
      poisoned: false,
    },
    fields,
    matchedRules: matchedRules.map((r) => ({
      id: r.id,
      title: r.title,
      rationale: r.rationale,
    })),
    candidates: retrieval.candidates,
    keptLeafTags: retrieval.keptLeafTags,
    propagatedAncestors,
    blockedAncestors,
    finalTags,
    contradictions,
    propagationSteps,
    projectedPoint: retrieval.projectedPoint,
    telemetry: {
      llmCalls: 5, // 4 field classifiers + 1 tag judge verification
      llmCallsSavedByCache: 0,
      estimatedLatencyMs: config.retrievalMode === 'bm25_only' ? 680 : 790,
      estimatedTokens: 1640,
    },
  };
}
