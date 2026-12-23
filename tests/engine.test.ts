import { describe, expect, it } from 'vitest';
import { getFacetCounts, TAXONOMY_BY_ID, TAXONOMY_NODES } from '../src/data/taxonomy';
import { runTaxonomyAudit } from '../src/engine/audit';
import {
  GOLDEN_EVAL_CASES,
  runEvalSuite,
  simulateQuarterlyEconomics,
} from '../src/engine/evalHarness';
import {
  BASELINE_PIPELINE_CONFIG,
  ClassificationCacheStore,
  DEFAULT_PIPELINE_CONFIG,
  runMenuPipeline,
} from '../src/engine/pipeline';
import {
  computeRulebookHash,
  DEFAULT_PROPAGATION_GUARDS,
  DEFAULT_SME_RULES,
  exportRulebookAsSkillMd,
} from '../src/engine/rulebook';

describe('186-node taxonomy integrity (#tx-data from mixtureofexperts.ca/blog/datassential)', () => {
  it('loads all 186 nodes with exact facet counts and zero structural orphans', () => {
    expect(TAXONOMY_NODES).toHaveLength(186);
    const counts = getFacetCounts();
    expect(counts).toEqual({
      dish: 80,
      beverage: 35,
      cuisine: 35,
      dietary: 12,
      ingredient: 12,
      flavor: 7,
      'menu-format': 5,
    });
    const audit = runTaxonomyAudit();
    expect(audit.orphanCount).toBe(0);
    expect(audit.crossFacetParentCount).toBe(0);
    expect(audit.maxDepth).toBe(3);
  });

  it('surfaces the 6 real ancestor-propagation edge cases and top embedding distance outliers', () => {
    const audit = runTaxonomyAudit();
    expect(audit.contradictions).toHaveLength(6);
    expect(TAXONOMY_BY_ID['iced-frozen-coffee'].parent).toBe('hot-drinks');
    expect(TAXONOMY_BY_ID['mocktails'].parent).toBe('cocktails');
    expect(TAXONOMY_BY_ID['non-alcoholic-beer'].parent).toBe('beer');
    expect(TAXONOMY_BY_ID['non-alcoholic-spirits'].parent).toBe('spirits-liqueurs');
    expect(TAXONOMY_BY_ID['stir-fry'].parent).toBe('meat-dishes');
    expect(TAXONOMY_BY_ID['pie'].parent).toBe('desserts');
    expect(audit.farthestPairs[0].childId).toBe('filled-pasta');
    expect(audit.farthestPairs[0].distance).toBeGreaterThan(0.48);
  });
});

describe('Cache key isolation and poisoning detection', () => {
  it('poisons Margarita under Cocktails when naive exact-text cache is primed with Margarita under Pizzas', () => {
    const store = new ClassificationCacheStore();
    const pizzaTrace = runMenuPipeline(
      {
        country: 'IT',
        section: 'Pizzas',
        name: 'Margarita',
        description: 'Pomodoro, fior di latte, basil',
      },
      { ...DEFAULT_PIPELINE_CONFIG, cacheMode: 'naive_text' },
      DEFAULT_SME_RULES,
      DEFAULT_PROPAGATION_GUARDS,
      store,
    );
    expect(pizzaTrace.cache.hit).toBe(false);
    expect(pizzaTrace.finalTags).toContain('pizza');

    const cocktailTrace = runMenuPipeline(
      {
        country: 'ES',
        section: 'Cocktails',
        name: 'Margarita',
        description: 'Blanco tequila, Cointreau, lime',
      },
      { ...DEFAULT_PIPELINE_CONFIG, cacheMode: 'naive_text' },
      DEFAULT_SME_RULES,
      DEFAULT_PROPAGATION_GUARDS,
      store,
    );
    expect(cocktailTrace.cache.hit).toBe(true);
    expect(cocktailTrace.cache.poisoned).toBe(true);
    expect(cocktailTrace.finalTags).toContain('pizza');
  });

  it('prevents cache poisoning when context-keyed cache includes country, section, text, and rulebook hash', () => {
    const store = new ClassificationCacheStore();
    runMenuPipeline(
      {
        country: 'IT',
        section: 'Pizzas',
        name: 'Margarita',
        description: 'Pomodoro, fior di latte, basil',
      },
      DEFAULT_PIPELINE_CONFIG,
      DEFAULT_SME_RULES,
      DEFAULT_PROPAGATION_GUARDS,
      store,
    );

    const cocktailTrace = runMenuPipeline(
      {
        country: 'ES',
        section: 'Cocktails',
        name: 'Margarita',
        description: 'Blanco tequila, Cointreau, lime',
      },
      DEFAULT_PIPELINE_CONFIG,
      DEFAULT_SME_RULES,
      DEFAULT_PROPAGATION_GUARDS,
      store,
    );
    expect(cocktailTrace.cache.hit).toBe(false);
    expect(cocktailTrace.cache.poisoned).toBe(false);
    expect(cocktailTrace.finalTags).toContain('cocktails');
    expect(cocktailTrace.finalTags).not.toContain('pizza');

    // Second identical lookup DOES hit context-keyed cache cleanly
    const repeatHit = runMenuPipeline(
      {
        country: 'ES',
        section: 'Cocktails',
        name: 'Margarita',
        description: 'Blanco tequila, Cointreau, lime',
      },
      DEFAULT_PIPELINE_CONFIG,
      DEFAULT_SME_RULES,
      DEFAULT_PROPAGATION_GUARDS,
      store,
    );
    expect(repeatHit.cache.hit).toBe(true);
    expect(repeatHit.cache.poisoned).toBe(false);
    expect(repeatHit.telemetry.llmCalls).toBe(0);
    expect(repeatHit.telemetry.llmCallsSavedByCache).toBe(5);
  });
});

describe('48-case golden multilingual evaluation harness', () => {
  it('contains exactly 48 cases across 5 suites', () => {
    expect(GOLDEN_EVAL_CASES).toHaveLength(48);
  });

  it('passes 100% (48/48) on the guarded hybrid pipeline with full SME rulebook', () => {
    const guarded = runEvalSuite(
      DEFAULT_PIPELINE_CONFIG,
      DEFAULT_SME_RULES,
      DEFAULT_PROPAGATION_GUARDS,
    );
    const failures = guarded.results
      .filter((r) => !r.passed)
      .map((r) => `${r.evalCase.id} (${r.evalCase.title}): ${r.failures.join('; ')} | tags=[${r.trace.finalTags.join(',')}]`);
    expect(failures).toEqual([]);
    expect(guarded.totalPassed).toBe(48);
    expect(guarded.passRate).toBe(1);
  });

  it('exposes substantial regressions on baseline (naive cache + raw propagation + BM25-only + no SME rules)', () => {
    const baseline = runEvalSuite(
      BASELINE_PIPELINE_CONFIG,
      DEFAULT_SME_RULES,
      DEFAULT_PROPAGATION_GUARDS,
    );
    expect(baseline.totalPassed).toBeLessThan(30);
    const cacheSuite = baseline.suites.find((s) => s.suite === 'cache_collisions')!;
    expect(cacheSuite.passed).toBe(0);
    const ancSuite = baseline.suites.find((s) => s.suite === 'ancestor_guards')!;
    expect(ancSuite.passed).toBeLessThan(5);
  });

  it('shows each individual guard improves pass rate independently', () => {
    const rawAnc = runEvalSuite(
      { ...DEFAULT_PIPELINE_CONFIG, ancestorMode: 'raw' },
      DEFAULT_SME_RULES,
      DEFAULT_PROPAGATION_GUARDS,
    );
    const naiveCache = runEvalSuite(
      { ...DEFAULT_PIPELINE_CONFIG, cacheMode: 'naive_text' },
      DEFAULT_SME_RULES,
      DEFAULT_PROPAGATION_GUARDS,
    );
    const noSme = runEvalSuite(
      { ...DEFAULT_PIPELINE_CONFIG, rulebookMode: 'baseline' },
      DEFAULT_SME_RULES,
      DEFAULT_PROPAGATION_GUARDS,
    );
    expect(rawAnc.totalPassed).toBeLessThan(48);
    expect(naiveCache.totalPassed).toBeLessThan(48);
    expect(noSme.totalPassed).toBeLessThan(48);
  });
});

describe('Rulebook versioning, SKILL.md export, and 40M-item economics', () => {
  it('changes rulebook hash when rules change and exports valid SKILL.md', () => {
    const h1 = computeRulebookHash(DEFAULT_SME_RULES, DEFAULT_PROPAGATION_GUARDS);
    const toggled = DEFAULT_SME_RULES.map((r, i) => (i === 0 ? { ...r, enabled: false } : r));
    const h2 = computeRulebookHash(toggled, DEFAULT_PROPAGATION_GUARDS);
    expect(h1).not.toBe(h2);

    const md = exportRulebookAsSkillMd(DEFAULT_SME_RULES, DEFAULT_PROPAGATION_GUARDS);
    expect(md).toContain('name: global-menu-classification-rulebook');
    expect(md).toContain(h1);
    expect(md).toContain('iced-frozen-coffee');
  });

  it('simulates 40M quarterly items with zero context-cache poisoning', () => {
    const sim = simulateQuarterlyEconomics({
      quarterlyItemsMillions: 40,
      naiveCacheHitRate: 0.72,
      contextCacheHitRate: 0.64,
      ambiguousItemShare: 0.018,
      modelArchitecture: 'foundation_llm',
      promptCachingEnabled: true,
    });
    expect(sim.quarterlyItems).toBe(40_000_000);
    expect(sim.callsSavedByCache).toBeGreaterThan(100_000_000);
    expect(sim.poisonedRowsNaiveCache).toBeGreaterThan(200_000);
    expect(sim.poisonedRowsContextCache).toBe(0);
  });
});
