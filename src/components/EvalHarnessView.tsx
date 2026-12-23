import React, { useMemo, useState } from 'react';
import { COUNTRY_OPTIONS } from '../data/menus';
import { TAXONOMY_NODES } from '../data/taxonomy';
import {
  simulateQuarterlyEconomics,
  SUITE_LABELS,
  type VolumeSimulationInput,
} from '../engine/evalHarness';
import {
  BASELINE_PIPELINE_CONFIG,
  DEFAULT_PIPELINE_CONFIG,
} from '../engine/pipeline';
import { exportRulebookAsSkillMd } from '../engine/rulebook';
import type {
  CountryCode,
  EvalCase,
  EvalRunReport,
  EvalSuiteId,
  MenuPart,
  PipelineConfig,
  PropagationGuardRule,
  SmeRule,
} from '../types';

interface EvalHarnessViewProps {
  config: PipelineConfig;
  setConfig: (next: PipelineConfig) => void;
  rules: SmeRule[];
  setRules: React.Dispatch<React.SetStateAction<SmeRule[]>>;
  guards: PropagationGuardRule[];
  setGuards: React.Dispatch<React.SetStateAction<PropagationGuardRule[]>>;
  currentReport: EvalRunReport;
  baselineReport: EvalRunReport;
  onInspectEvalCase: (evalCase: EvalCase) => void;
}

export const EvalHarnessView: React.FC<EvalHarnessViewProps> = ({
  config,
  setConfig,
  rules,
  setRules,
  guards,
  setGuards,
  currentReport,
  baselineReport,
  onInspectEvalCase,
}) => {
  const [suiteFilter, setSuiteFilter] = useState<EvalSuiteId | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'failed' | 'passed'>('all');
  const [exportModal, setExportModal] = useState<'skill' | 'json' | null>(null);
  const [copied, setCopied] = useState(false);

  // Add Custom SME Rule state
  const [newRuleTitle, setNewRuleTitle] = useState('');
  const [newRuleCountry, setNewRuleCountry] = useState<CountryCode | '*'>('CA');
  const [newRuleRegex, setNewRuleRegex] = useState('');
  const [newRuleSection, setNewRuleSection] = useState('');
  const [newRuleMenuPart, setNewRuleMenuPart] = useState<MenuPart | ''>('');
  const [newRuleBoostTag, setNewRuleBoostTag] = useState('fried-potato-sides');

  // 40M-item Quarterly Volume Simulator
  const [volParams, setVolParams] = useState<VolumeSimulationInput>({
    quarterlyItemsMillions: 40,
    naiveCacheHitRate: 0.72,
    contextCacheHitRate: 0.64,
    ambiguousItemShare: 0.018,
    modelArchitecture: 'foundation_llm',
    promptCachingEnabled: true,
  });

  const economics = useMemo(
    () => simulateQuarterlyEconomics(volParams),
    [volParams],
  );

  const filteredResults = useMemo(() => {
    return currentReport.results.filter((r) => {
      if (suiteFilter !== 'all' && r.evalCase.suite !== suiteFilter) return false;
      if (statusFilter === 'failed' && r.passed) return false;
      if (statusFilter === 'passed' && !r.passed) return false;
      return true;
    });
  }, [currentReport, suiteFilter, statusFilter]);

  const exportText = useMemo(() => {
    if (exportModal === 'skill') return exportRulebookAsSkillMd(rules, guards);
    if (exportModal === 'json')
      return JSON.stringify(
        { rulebookHash: currentReport.rulebookHash, rules, guards },
        null,
        2,
      );
    return '';
  }, [exportModal, rules, guards, currentReport.rulebookHash]);

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleTitle.trim() || (!newRuleRegex.trim() && !newRuleSection.trim())) return;
    const rule: SmeRule = {
      id: `sme-custom-${Date.now().toString(36)}`,
      title: newRuleTitle.trim(),
      countries: newRuleCountry === '*' ? ['*'] : [newRuleCountry],
      matchText: newRuleRegex.trim() || undefined,
      matchSection: newRuleSection.trim() || undefined,
      enabled: true,
      isCustom: true,
      rationale: 'Custom SME rule added during live review loop.',
      effects: {
        menuPart: newRuleMenuPart || undefined,
        boostTags: newRuleBoostTag ? [newRuleBoostTag] : undefined,
      },
    };
    setRules((prev) => [rule, ...prev]);
    setNewRuleTitle('');
    setNewRuleRegex('');
    setNewRuleSection('');
  };

  const deltaPts = Math.round((currentReport.passRate - baselineReport.passRate) * 100);

  return (
    <div>
      <h1 className="section-heading">48-Case Eval Harness, SME Rulebook &amp; Scale Simulator</h1>
      <p className="section-lead">
        Deterministic benchmark covering the five European menus, regional homonyms, cross-context
        cache collision sequences, ancestor-propagation traps, and multilingual hybrid retrieval.
        Toggle any pipeline guard or edit SME rules live to watch pass rate and regressions
        re-compute immediately.
      </p>

      {/* Top Scoreboard + Ablation Toggles */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Current Config Pass Rate</div>
          <div
            className="kpi-value"
            style={{
              color:
                currentReport.passRate >= 0.98
                  ? 'var(--pass)'
                  : currentReport.passRate >= 0.75
                    ? 'var(--warn)'
                    : 'var(--fail)',
            }}
          >
            {(currentReport.passRate * 100).toFixed(1)}%
          </div>
          <div className="kpi-note">
            {currentReport.totalPassed} / {currentReport.totalCases} passed in{' '}
            {currentReport.durationMs} ms
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Baseline Pass Rate</div>
          <div className="kpi-value" style={{ color: 'var(--ink-muted)' }}>
            {(baselineReport.passRate * 100).toFixed(1)}%
          </div>
          <div className="kpi-note">
            {baselineReport.totalPassed} / {baselineReport.totalCases} (naive cache + raw tree +
            BM25 + no SME)
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Lift Over Baseline</div>
          <div
            className="kpi-value"
            style={{ color: deltaPts >= 0 ? 'var(--pass)' : 'var(--fail)' }}
          >
            {deltaPts >= 0 ? `+${deltaPts}` : deltaPts} pts
          </div>
          <div className="kpi-note">
            +{currentReport.totalPassed - baselineReport.totalPassed} golden cases fixed
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Rulebook Version Hash</div>
          <div className="kpi-value" style={{ fontFamily: 'var(--mono)', fontSize: 22, paddingTop: 6 }}>
            {currentReport.rulebookHash}
          </div>
          <div className="kpi-note">Auto-invalidates stale cache keys on rule edit</div>
        </div>
      </div>

      {/* Live Ablation Switchboard */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Live Ablation Controls</h2>
            <p className="card-subtitle">
              Isolate the exact benchmark impact of each engineering fix in real time.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setConfig({ ...BASELINE_PIPELINE_CONFIG })}
            >
              Load Baseline ({baselineReport.totalPassed}/48)
            </button>
            <button
              type="button"
              className="btn btn-copper btn-sm"
              onClick={() => setConfig({ ...DEFAULT_PIPELINE_CONFIG })}
            >
              Load Full Guarded (48/48)
            </button>
          </div>
        </div>

        <div className="four-fields">
          <div className="seg-group">
            <div className="seg-label">Cache Keying</div>
            <div className="seg-control">
              <button
                type="button"
                className={`seg-btn ${config.cacheMode === 'naive_text' ? 'active warn' : ''}`}
                onClick={() => setConfig({ ...config, cacheMode: 'naive_text' })}
              >
                Naive Text
              </button>
              <button
                type="button"
                className={`seg-btn ${config.cacheMode === 'context_keyed' ? 'active good' : ''}`}
                onClick={() => setConfig({ ...config, cacheMode: 'context_keyed' })}
              >
                Context Key
              </button>
            </div>
          </div>

          <div className="seg-group">
            <div className="seg-label">Ancestor Propagation</div>
            <div className="seg-control">
              <button
                type="button"
                className={`seg-btn ${config.ancestorMode === 'raw' ? 'active warn' : ''}`}
                onClick={() => setConfig({ ...config, ancestorMode: 'raw' })}
              >
                Raw Climb
              </button>
              <button
                type="button"
                className={`seg-btn ${config.ancestorMode === 'guarded' ? 'active good' : ''}`}
                onClick={() => setConfig({ ...config, ancestorMode: 'guarded' })}
              >
                Guarded
              </button>
            </div>
          </div>

          <div className="seg-group">
            <div className="seg-label">SME Rulebook</div>
            <div className="seg-control">
              <button
                type="button"
                className={`seg-btn ${config.rulebookMode === 'baseline' ? 'active warn' : ''}`}
                onClick={() => setConfig({ ...config, rulebookMode: 'baseline' })}
              >
                Disabled
              </button>
              <button
                type="button"
                className={`seg-btn ${config.rulebookMode === 'full_sme' ? 'active good' : ''}`}
                onClick={() => setConfig({ ...config, rulebookMode: 'full_sme' })}
              >
                Active
              </button>
            </div>
          </div>

          <div className="seg-group">
            <div className="seg-label">Tag Retrieval</div>
            <div className="seg-control">
              <button
                type="button"
                className={`seg-btn ${config.retrievalMode === 'bm25_only' ? 'active' : ''}`}
                onClick={() => setConfig({ ...config, retrievalMode: 'bm25_only' })}
              >
                BM25
              </button>
              <button
                type="button"
                className={`seg-btn ${config.retrievalMode === 'hybrid' ? 'active good' : ''}`}
                onClick={() => setConfig({ ...config, retrievalMode: 'hybrid' })}
              >
                Hybrid
              </button>
              <button
                type="button"
                className={`seg-btn ${config.retrievalMode === 'vector_only' ? 'active' : ''}`}
                onClick={() => setConfig({ ...config, retrievalMode: 'vector_only' })}
              >
                Vector
              </button>
            </div>
          </div>
        </div>

        {/* Per-Suite Breakdown Bars */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
            gap: 10,
            marginTop: 16,
          }}
        >
          {currentReport.suites.map((s) => {
            const baseSuite = baselineReport.suites.find((b) => b.suite === s.suite);
            return (
              <div
                key={s.suite}
                style={{
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  borderRadius: 7,
                  padding: '9px 11px',
                  cursor: 'pointer',
                }}
                onClick={() =>
                  setSuiteFilter(suiteFilter === s.suite ? 'all' : s.suite)
                }
              >
                <div style={{ fontSize: 11.5, fontWeight: 600, minHeight: 32 }}>
                  {s.label}
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontFamily: 'var(--mono)',
                    fontSize: 12,
                    marginTop: 4,
                  }}
                >
                  <strong>
                    {s.passed}/{s.total}
                  </strong>
                  <span style={{ color: 'var(--ink-subtle)' }}>
                    base {baseSuite?.passed ?? 0}/{s.total}
                  </span>
                </div>
                <div className="progress-track" style={{ marginTop: 6 }}>
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.round(s.passRate * 100)}%`,
                      background:
                        s.passRate === 1
                          ? 'var(--pass)'
                          : s.passRate >= 0.6
                            ? 'var(--warn)'
                            : 'var(--fail)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 48-Case Regression Table */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">
              Evaluation Case Results ({filteredResults.length} shown)
            </h2>
            <p className="card-subtitle">
              Click &ldquo;Inspect Trace →&rdquo; on any case to reproduce it live in the Pipeline
              Playground.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <select
              className="select"
              style={{ width: 220 }}
              value={suiteFilter}
              onChange={(e) => setSuiteFilter(e.target.value as EvalSuiteId | 'all')}
            >
              <option value="all">All 5 suites (48 cases)</option>
              {(Object.keys(SUITE_LABELS) as EvalSuiteId[]).map((sid) => (
                <option key={sid} value={sid}>
                  {SUITE_LABELS[sid]}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={`btn btn-sm ${statusFilter === 'all' ? 'btn-primary' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              All
            </button>
            <button
              type="button"
              className={`btn btn-sm ${statusFilter === 'failed' ? 'btn-primary' : ''}`}
              onClick={() => setStatusFilter('failed')}
            >
              Failed ({currentReport.totalCases - currentReport.totalPassed})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${statusFilter === 'passed' ? 'btn-primary' : ''}`}
              onClick={() => setStatusFilter('passed')}
            >
              Passed ({currentReport.totalPassed})
            </button>
          </div>
        </div>

        <div style={{ maxHeight: 360, overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Case</th>
                <th>Status</th>
                <th>Output / Failure Diagnostics</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredResults.map((r) => (
                <tr key={r.evalCase.id}>
                  <td style={{ fontFamily: 'var(--mono)', fontSize: 11.5 }}>{r.evalCase.id}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.evalCase.title}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-subtle)' }}>
                      {r.evalCase.input.country} · {r.evalCase.input.section}
                    </div>
                  </td>
                  <td>
                    <span className={`pill ${r.passed ? 'pill-pass' : 'pill-fail'}`}>
                      {r.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </td>
                  <td>
                    {r.passed ? (
                      <span
                        style={{
                          fontFamily: 'var(--mono)',
                          fontSize: 11.5,
                          color: 'var(--ink-muted)',
                        }}
                      >
                        {r.trace.fields.menuPart} · [{r.trace.finalTags.slice(0, 4).join(', ')}]
                      </span>
                    ) : (
                      <div style={{ color: 'var(--fail)', fontSize: 12 }}>
                        {r.failures.join(' · ')}
                      </div>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onInspectEvalCase(r.evalCase)}
                    >
                      Inspect Trace →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SME Rulebook Editor + 40M-Item Quarterly Scale Simulator */}
      <div className="audit-grid">
        {/* Live SME Rulebook & Guards Editor */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Live SME Rulebook &amp; Propagation Guards</h2>
              <p className="card-subtitle">
                Toggle or add domain rules, verify against the 48-case eval, and export as an
                agent-ready <code>SKILL.md</code> or JSON artifact.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-copper btn-sm"
                onClick={() => setExportModal('skill')}
              >
                Export SKILL.md
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setExportModal('json')}
              >
                JSON
              </button>
            </div>
          </div>

          {/* Add Custom SME Rule Form */}
          <form
            onSubmit={handleAddRule}
            style={{
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: 12,
              marginBottom: 12,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>
              + Add Custom SME Rule (live)
            </div>
            <div className="field-grid" style={{ marginBottom: 8 }}>
              <input
                className="input"
                placeholder='Rule title (e.g. "Canada Poutine")'
                value={newRuleTitle}
                onChange={(e) => setNewRuleTitle(e.target.value)}
              />
              <select
                className="select"
                value={newRuleCountry}
                onChange={(e) => setNewRuleCountry(e.target.value as CountryCode | '*')}
              >
                <option value="*">* — All Countries</option>
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                className="input"
                placeholder="Item text regex (e.g. poutine)"
                value={newRuleRegex}
                onChange={(e) => setNewRuleRegex(e.target.value)}
              />
              <input
                className="input"
                placeholder="Section regex (optional)"
                value={newRuleSection}
                onChange={(e) => setNewRuleSection(e.target.value)}
              />
              <select
                className="select"
                value={newRuleMenuPart}
                onChange={(e) => setNewRuleMenuPart(e.target.value as MenuPart | '')}
              >
                <option value="">Menu part (keep inferred)</option>
                <option value="starter">starter</option>
                <option value="main">main</option>
                <option value="side">side</option>
                <option value="dessert">dessert</option>
                <option value="beverage">beverage</option>
              </select>
              <select
                className="select"
                value={newRuleBoostTag}
                onChange={(e) => setNewRuleBoostTag(e.target.value)}
              >
                {TAXONOMY_NODES.map((n) => (
                  <option key={n.id} value={n.id}>
                    Boost: {n.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btn-primary btn-sm">
              Add Rule &amp; Re-Hash Rulebook
            </button>
          </form>

          <div
            style={{
              fontSize: 11.5,
              fontWeight: 600,
              color: 'var(--ink-subtle)',
              textTransform: 'uppercase',
              marginBottom: 6,
            }}
          >
            Propagation Guards ({guards.filter((g) => g.enabled).length}/{guards.length} enabled)
          </div>
          <div className="stack" style={{ gap: 6, marginBottom: 14 }}>
            {guards.map((g) => (
              <label
                key={g.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: '7px 10px',
                  background: g.enabled ? 'var(--pass-soft)' : 'var(--bg)',
                  border: '1px solid var(--border)',
                  borderRadius: 7,
                  cursor: 'pointer',
                  fontSize: 12.5,
                }}
              >
                <input
                  type="checkbox"
                  checked={g.enabled}
                  onChange={() =>
                    setGuards((prev) =>
                      prev.map((x) => (x.id === g.id ? { ...x, enabled: !x.enabled } : x)),
                    )
                  }
                  style={{ marginTop: 3 }}
                />
                <div>
                  <div style={{ fontWeight: 600 }}>{g.summary}</div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--ink-muted)' }}>
                    {g.leafId} -x-&gt; {g.blockedAncestorIds.join(', ')} ({g.condition})
                  </div>
                </div>
              </label>
            ))}
          </div>

          <div
            style={{
              fontSize: 11.5,
              fontWeight: 600,
              color: 'var(--ink-subtle)',
              textTransform: 'uppercase',
              marginBottom: 6,
            }}
          >
            Regional &amp; Contextual SME Rules ({rules.filter((r) => r.enabled).length}/{rules.length}{' '}
            enabled)
          </div>
          <div className="stack" style={{ gap: 6, maxHeight: 240, overflowY: 'auto' }}>
            {rules.map((r) => (
              <label
                key={r.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: '7px 10px',
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  borderRadius: 7,
                  cursor: 'pointer',
                  fontSize: 12.5,
                }}
              >
                <input
                  type="checkbox"
                  checked={r.enabled}
                  onChange={() =>
                    setRules((prev) =>
                      prev.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)),
                    )
                  }
                  style={{ marginTop: 3 }}
                />
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {r.title}{' '}
                    <span className="pill pill-mono pill-neutral">
                      {r.countries.join(',')}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{r.rationale}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* 40M-Item Quarterly Scale & Unit Economics Simulator */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">40M-Item Quarterly Scale &amp; Cache Economics</h2>
              <p className="card-subtitle">
                Models the trade-off between naive exact-text caching and context-keyed caching
                across 15 countries (comparing general LLMs vs typed decision models like TypeSafe
                AI&apos;s Jev referenced in the post).
              </p>
            </div>
          </div>

          <div className="stack" style={{ gap: 14 }}>
            <div className="field">
              <div className="seg-label">
                <span>Quarterly Menu Items</span>
                <span style={{ fontFamily: 'var(--mono)' }}>
                  {volParams.quarterlyItemsMillions}M items / quarter
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                step={5}
                value={volParams.quarterlyItemsMillions}
                onChange={(e) =>
                  setVolParams({
                    ...volParams,
                    quarterlyItemsMillions: Number(e.target.value),
                  })
                }
                style={{ accentColor: 'var(--copper)' }}
              />
            </div>

            <div className="field">
              <div className="seg-label">
                <span>Context-Keyed Cache Hit Rate</span>
                <span style={{ fontFamily: 'var(--mono)' }}>
                  {Math.round(volParams.contextCacheHitRate * 100)}% (vs{' '}
                  {Math.round(volParams.naiveCacheHitRate * 100)}% naive)
                </span>
              </div>
              <input
                type="range"
                min={0.25}
                max={0.85}
                step={0.01}
                value={volParams.contextCacheHitRate}
                onChange={(e) => {
                  const ctx = Number(e.target.value);
                  setVolParams({
                    ...volParams,
                    contextCacheHitRate: ctx,
                    naiveCacheHitRate: Math.min(0.92, Number((ctx + 0.08).toFixed(2))),
                  });
                }}
                style={{ accentColor: 'var(--copper)' }}
              />
            </div>

            <div className="field">
              <div className="seg-label">
                <span>Contextual Homonym Share (Margarita, Chips, Caesar, Entrée, Pie...)</span>
                <span style={{ fontFamily: 'var(--mono)' }}>
                  {(volParams.ambiguousItemShare * 100).toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={0.005}
                max={0.05}
                step={0.001}
                value={volParams.ambiguousItemShare}
                onChange={(e) =>
                  setVolParams({
                    ...volParams,
                    ambiguousItemShare: Number(e.target.value),
                  })
                }
                style={{ accentColor: 'var(--copper)' }}
              />
            </div>

            <div className="field-grid">
              <div className="seg-group">
                <div className="seg-label">Classifier Model Tier</div>
                <div className="seg-control">
                  <button
                    type="button"
                    className={`seg-btn ${
                      volParams.modelArchitecture === 'foundation_llm' ? 'active' : ''
                    }`}
                    onClick={() =>
                      setVolParams({ ...volParams, modelArchitecture: 'foundation_llm' })
                    }
                  >
                    Foundation LLM
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${
                      volParams.modelArchitecture === 'decision_model_jev' ? 'active good' : ''
                    }`}
                    onClick={() =>
                      setVolParams({ ...volParams, modelArchitecture: 'decision_model_jev' })
                    }
                  >
                    Decision Model (Jev)
                  </button>
                </div>
              </div>

              <div className="seg-group">
                <div className="seg-label">Prompt Caching</div>
                <div className="seg-control">
                  <button
                    type="button"
                    className={`seg-btn ${!volParams.promptCachingEnabled ? 'active' : ''}`}
                    onClick={() =>
                      setVolParams({ ...volParams, promptCachingEnabled: false })
                    }
                  >
                    Off
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${volParams.promptCachingEnabled ? 'active good' : ''}`}
                    onClick={() =>
                      setVolParams({ ...volParams, promptCachingEnabled: true })
                    }
                  >
                    On
                  </button>
                </div>
              </div>
            </div>

            <div className="field-grid" style={{ marginTop: 4 }}>
              <div className="field-kv">
                <div className="field-kv-label">Model Calls Saved / Qtr</div>
                <div className="field-kv-val" style={{ fontSize: 18, color: 'var(--pass)' }}>
                  {(economics.callsSavedByCache / 1_000_000).toFixed(1)}M
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                  of {(economics.llmCallsWithoutCache / 1_000_000).toFixed(0)}M total calls
                </div>
              </div>

              <div className="field-kv">
                <div className="field-kv-label">Est. Inference Cost / Qtr</div>
                <div className="field-kv-val" style={{ fontSize: 18 }}>
                  ${economics.estimatedCostWithCacheUsd.toLocaleString()}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                  down from ${economics.estimatedCostWithoutCacheUsd.toLocaleString()} uncached
                </div>
              </div>

              <div className="field-kv" style={{ background: 'var(--fail-soft)', borderColor: '#e6b5af' }}>
                <div className="field-kv-label" style={{ color: 'var(--fail)' }}>
                  Poisoned Rows (Naive Text Key)
                </div>
                <div className="field-kv-val" style={{ fontSize: 18, color: 'var(--fail)' }}>
                  {economics.poisonedRowsNaiveCache.toLocaleString()}
                </div>
                <div style={{ fontSize: 11.5, color: '#7d1f15' }}>
                  cross-section / cross-country collisions / qtr
                </div>
              </div>

              <div className="field-kv" style={{ background: 'var(--pass-soft)', borderColor: '#b4dcc8' }}>
                <div className="field-kv-label" style={{ color: 'var(--pass)' }}>
                  Poisoned Rows (Context-Keyed)
                </div>
                <div className="field-kv-val" style={{ fontSize: 18, color: 'var(--pass)' }}>
                  0
                </div>
                <div style={{ fontSize: 11.5, color: '#1a4e34' }}>
                  isolated by country + section + rulebook hash
                </div>
              </div>
            </div>

            <div className="alert-banner alert-warn" style={{ marginTop: 0 }}>
              <strong>Modelling note:</strong> Cost estimates are directional order-of-magnitude
              illustrations (5 classifier/judge calls per uncached item) rather than Datassential
              production billing figures. The structural point is that scoping the cache key by
              <code> (country, section, item_text, rulebook_hash)</code> gives up only a small
              share of cross-context hits while eliminating hundreds of thousands of silent
              homonym collisions per quarter.
            </div>
          </div>
        </div>
      </div>

      {/* Export Modal */}
      {exportModal && (
        <div className="modal-backdrop" onClick={() => setExportModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <strong>
                {exportModal === 'skill'
                  ? 'Exported Agent Skill (SKILL.md)'
                  : 'Exported Rulebook JSON'}
              </strong>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-copper btn-sm"
                  onClick={handleCopyExport}
                >
                  {copied ? 'Copied!' : 'Copy'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setExportModal(null)}
                >
                  Close
                </button>
              </div>
            </div>
            <div className="modal-body">
              <pre className="pre-code">{exportText}</pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
