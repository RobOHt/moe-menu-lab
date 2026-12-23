import React, { useMemo, useRef, useState } from 'react';
import { ALL_PRESET_ITEMS } from './data/menus';
import { runEvalSuite } from './engine/evalHarness';
import {
  BASELINE_PIPELINE_CONFIG,
  ClassificationCacheStore,
  DEFAULT_PIPELINE_CONFIG,
  runMenuPipeline,
} from './engine/pipeline';
import {
  DEFAULT_PROPAGATION_GUARDS,
  DEFAULT_SME_RULES,
} from './engine/rulebook';
import type {
  EvalCase,
  MenuItemInput,
  PipelineConfig,
  PropagationGuardRule,
  SmeRule,
} from './types';
import { EvalHarnessView } from './components/EvalHarnessView';
import { PipelinePlayground } from './components/PipelinePlayground';
import { TaxonomyAuditView } from './components/TaxonomyAuditView';

type TabId = 'playground' | 'audit' | 'evals';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('playground');
  const [input, setInput] = useState<MenuItemInput>(ALL_PRESET_ITEMS[0]);
  const [config, setConfig] = useState<PipelineConfig>({ ...DEFAULT_PIPELINE_CONFIG });
  const [rules, setRules] = useState<SmeRule[]>(() =>
    DEFAULT_SME_RULES.map((r) => ({ ...r })),
  );
  const [guards, setGuards] = useState<PropagationGuardRule[]>(() =>
    DEFAULT_PROPAGATION_GUARDS.map((g) => ({ ...g })),
  );

  // Persistent session cache for interactive Playground experiments
  const cacheRef = useRef<ClassificationCacheStore>(new ClassificationCacheStore());
  const [cacheVersion, setCacheVersion] = useState<number>(0);

  // Compute live trace for Playground (read-only lookup against session cache unless user clicks Run & Cache)
  const liveTrace = useMemo(() => {
    void cacheVersion;
    const peekKey = cacheRef.current.buildKey(
      input,
      config.cacheMode,
      runMenuPipeline(input, config, rules, guards).rulebookHash,
    );
    const hasHit = Boolean(cacheRef.current.get(peekKey));
    if (hasHit) {
      return runMenuPipeline(input, config, rules, guards, cacheRef.current);
    }
    return runMenuPipeline(input, config, rules, guards);
  }, [input, config, rules, guards, cacheVersion]);

  const cacheEntries = useMemo(() => {
    void cacheVersion;
    return cacheRef.current.list();
  }, [cacheVersion]);

  // Compute 48-case golden eval reports live
  const currentEvalReport = useMemo(
    () => runEvalSuite(config, rules, guards),
    [config, rules, guards],
  );
  const baselineEvalReport = useMemo(
    () => runEvalSuite(BASELINE_PIPELINE_CONFIG, DEFAULT_SME_RULES, DEFAULT_PROPAGATION_GUARDS),
    [],
  );

  const handleRunAndCache = () => {
    runMenuPipeline(input, config, rules, guards, cacheRef.current);
    setCacheVersion((v) => v + 1);
  };

  const handleClearCache = () => {
    cacheRef.current.clear();
    setCacheVersion((v) => v + 1);
  };

  const handleRunCacheCollisionDemo = () => {
    const pizzaItem = ALL_PRESET_ITEMS.find((i) => i.id === 'hom-margarita-pizza')!;
    const cocktailItem = ALL_PRESET_ITEMS.find((i) => i.id === 'hom-margarita-cocktail')!;
    const naiveCfg: PipelineConfig = {
      ...config,
      cacheMode: 'naive_text',
      rulebookMode: 'full_sme',
    };
    cacheRef.current.clear();
    // 1. Prime cache with Margarita under Pizzas
    runMenuPipeline(pizzaItem, naiveCfg, rules, guards, cacheRef.current);
    // 2. Switch UI to Margarita under Cocktails in naive_text mode -> instant poisoned hit!
    setConfig(naiveCfg);
    setInput({ ...cocktailItem });
    setCacheVersion((v) => v + 1);
    setActiveTab('playground');
  };

  const handleRunPresetWithMode = (
    itemId: string,
    overrideConfig?: Partial<PipelineConfig>,
  ) => {
    const found = ALL_PRESET_ITEMS.find((i) => i.id === itemId);
    if (!found) return;
    cacheRef.current.clear();
    if (overrideConfig) {
      setConfig((prev) => ({ ...prev, ...overrideConfig }));
    }
    setInput({ ...found });
    setCacheVersion((v) => v + 1);
    setActiveTab('playground');
  };

  const handleReplayAuditExample = (
    item: MenuItemInput,
    overrideConfig?: Partial<PipelineConfig>,
  ) => {
    cacheRef.current.clear();
    if (overrideConfig) {
      setConfig((prev) => ({ ...prev, ...overrideConfig }));
    }
    setInput({ ...item });
    setCacheVersion((v) => v + 1);
    setActiveTab('playground');
  };

  const handleInspectEvalCase = (evalCase: EvalCase) => {
    cacheRef.current.clear();
    if (evalCase.primeCacheWith) {
      runMenuPipeline(evalCase.primeCacheWith, config, rules, guards, cacheRef.current);
    }
    setInput({ ...evalCase.input });
    setCacheVersion((v) => v + 1);
    setActiveTab('playground');
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark">ML</div>
            <div>
              <div className="brand-title">MenuLab</div>
              <div className="brand-sub">
                Taxonomy Auditor, Hybrid Retrieval &amp; Eval Workbench · Built on MoE&apos;s Dec
                15 Datassential Architecture
              </div>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Workspace views">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'playground' ? 'active' : ''}`}
              onClick={() => setActiveTab('playground')}
            >
              1. Pipeline Playground
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'audit' ? 'active' : ''}`}
              onClick={() => setActiveTab('audit')}
            >
              2. 186-Node Audit
              <span className="nav-badge">6 traps</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'evals' ? 'active' : ''}`}
              onClick={() => setActiveTab('evals')}
            >
              3. Eval Harness &amp; Scale
              <span className="nav-badge">
                {currentEvalReport.totalPassed}/{currentEvalReport.totalCases}
              </span>
            </button>
          </nav>
        </div>
      </header>

      <div className="telemetry-ribbon">
        <div className="telemetry-inner">
          <div className="telemetry-items">
            <span className="telemetry-stat">
              <span className="telemetry-dot" />
              Taxonomy: <strong>186 nodes / 7 facets</strong>
            </span>
            <span className="telemetry-stat">
              <span className="telemetry-dot pass" />
              Golden Eval:{' '}
              <strong>
                {baselineEvalReport.totalPassed}/48 → {currentEvalReport.totalPassed}/48 (
                {(currentEvalReport.passRate * 100).toFixed(1)}%)
              </strong>
            </span>
            <span className="telemetry-stat">
              Cache:{' '}
              <strong>
                {config.cacheMode === 'context_keyed' ? 'context-keyed' : 'naive-text'}
              </strong>
            </span>
            <span className="telemetry-stat">
              Ancestors: <strong>{config.ancestorMode}</strong>
            </span>
          </div>
          <a
            className="telemetry-link"
            href="https://mixtureofexperts.ca/blog/datassential"
            target="_blank"
            rel="noreferrer"
          >
            Source post: mixtureofexperts.ca/blog/datassential ↗
          </a>
        </div>
      </div>

      <main className="main-content">
        {activeTab === 'playground' && (
          <PipelinePlayground
            input={input}
            setInput={setInput}
            config={config}
            setConfig={setConfig}
            trace={liveTrace}
            cacheEntries={cacheEntries}
            onRunCurrent={handleRunAndCache}
            onClearCache={handleClearCache}
            onRunCacheCollisionDemo={handleRunCacheCollisionDemo}
            onRunPresetWithMode={handleRunPresetWithMode}
          />
        )}

        {activeTab === 'audit' && (
          <TaxonomyAuditView onReplayExample={handleReplayAuditExample} />
        )}

        {activeTab === 'evals' && (
          <EvalHarnessView
            config={config}
            setConfig={setConfig}
            rules={rules}
            setRules={setRules}
            guards={guards}
            setGuards={setGuards}
            currentReport={currentEvalReport}
            baselineReport={baselineEvalReport}
            onInspectEvalCase={handleInspectEvalCase}
          />
        )}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <div>
            <strong>Scope &amp; attribution:</strong> Independent client-side evaluation workbench
            by Robin Zhong using the 186-node taxonomy JSON published in Mixture of Experts &amp;
            Datassential&apos;s Dec 15, 2026 blog post. Uses deterministic in-browser BM25 +
            culinary concept scoring rather than live Cohere embeddings or AWS Glue/Fargate
            inference at 40M-item scale.
          </div>
          <div>
            <a
              href="https://github.com/RobOHt/moe-menu-lab"
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--copper-dark)', fontWeight: 600, textDecoration: 'none' }}
            >
              github.com/RobOHt/moe-menu-lab ↗
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
