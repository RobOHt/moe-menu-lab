import React, { useState } from 'react';
import { ALL_PRESET_ITEMS, COUNTRY_OPTIONS, PRESET_GROUPS } from '../data/menus';
import { FACET_META, getTaxonomyNode } from '../data/taxonomy';
import type { CachedClassification } from '../engine/pipeline';
import type {
  MenuItemInput,
  PipelineConfig,
  PipelineTrace,
} from '../types';
import { EmbeddingMap } from './EmbeddingMap';

interface PipelinePlaygroundProps {
  input: MenuItemInput;
  setInput: (next: MenuItemInput) => void;
  config: PipelineConfig;
  setConfig: (next: PipelineConfig) => void;
  trace: PipelineTrace;
  cacheEntries: CachedClassification[];
  onRunCurrent: () => void;
  onClearCache: () => void;
  onRunCacheCollisionDemo: () => void;
  onRunPresetWithMode: (itemId: string, overrideConfig?: Partial<PipelineConfig>) => void;
}

export const PipelinePlayground: React.FC<PipelinePlaygroundProps> = ({
  input,
  setInput,
  config,
  setConfig,
  trace,
  cacheEntries,
  onRunCurrent,
  onClearCache,
  onRunCacheCollisionDemo,
  onRunPresetWithMode,
}) => {
  const [activeGroupId, setActiveGroupId] = useState<string>(PRESET_GROUPS[0].id);
  const activeGroup = PRESET_GROUPS.find((g) => g.id === activeGroupId) ?? PRESET_GROUPS[0];

  const selectPreset = (item: MenuItemInput) => {
    setInput({ ...item });
  };

  return (
    <div>
      {/* One-click founder demo scenarios */}
      <div className="scenario-bar">
        <span className="scenario-label">Quick Repros:</span>
        <button
          type="button"
          className="btn btn-copper btn-sm"
          onClick={onRunCacheCollisionDemo}
        >
          1. Cache Poisoning: Margarita (Pizza → Cocktail)
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() =>
            onRunPresetWithMode('trap-iced-latte', { ancestorMode: 'raw' })
          }
        >
          2. Iced Latte → Hot Drinks Trap
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() =>
            onRunPresetWithMode('trap-vegan-stirfry', { ancestorMode: 'raw' })
          }
        >
          3. Vegan Stir-Fry → Meat Dishes Trap
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() =>
            onRunPresetWithMode('trap-steak-pie', {
              ancestorMode: 'raw',
              rulebookMode: 'baseline',
            })
          }
        >
          4. UK Steak &amp; Ale Pie → Desserts Trap
        </button>
      </div>

      <div className="playground-grid">
        {/* LEFT COLUMN: Input + Presets + Pipeline Toggles + Cache Inspector */}
        <div className="stack">
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Menu Item Input</h2>
                <p className="card-subtitle">
                  Pick a menu item from the Dec 15 blog or edit any field live.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onRunCurrent}
              >
                Run &amp; Cache
              </button>
            </div>

            <div className="preset-tabs">
              {PRESET_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`btn btn-sm ${activeGroupId === g.id ? 'btn-primary' : ''}`}
                  onClick={() => setActiveGroupId(g.id)}
                >
                  {g.label.split(' (')[0]}
                </button>
              ))}
            </div>

            <div className="preset-list" style={{ marginBottom: 14 }}>
              {activeGroup.items.map((item) => {
                const isSelected =
                  input.name === item.name &&
                  input.section === item.section &&
                  input.country === item.country;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`preset-item ${isSelected ? 'active' : ''}`}
                    onClick={() => selectPreset(item)}
                  >
                    <div className="preset-item-top">
                      <span>{item.name}</span>
                      <span className="pill pill-mono pill-neutral">
                        {item.country}
                      </span>
                    </div>
                    <div className="preset-item-meta">
                      {item.restaurant ? `${item.restaurant} · ` : ''}
                      {item.section}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="stack" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="item-name">Item Name</label>
                <input
                  id="item-name"
                  className="input"
                  value={input.name}
                  onChange={(e) => setInput({ ...input, id: 'custom', name: e.target.value })}
                />
              </div>

              <div className="field-grid">
                <div className="field">
                  <label htmlFor="item-section">Menu Section</label>
                  <input
                    id="item-section"
                    className="input"
                    value={input.section}
                    onChange={(e) => setInput({ ...input, section: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="item-country">Country</label>
                  <select
                    id="item-country"
                    className="select"
                    value={input.country}
                    onChange={(e) =>
                      setInput({
                        ...input,
                        country: e.target.value as MenuItemInput['country'],
                      })
                    }
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label htmlFor="item-desc">Description / Allergens</label>
                <textarea
                  id="item-desc"
                  className="textarea"
                  value={input.description}
                  onChange={(e) => setInput({ ...input, description: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Pipeline Configuration Knobs */}
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Pipeline Architecture Controls</h2>
                <p className="card-subtitle">
                  Flip any guard on or off to inspect live trace diffs.
                </p>
              </div>
            </div>

            <div className="stack" style={{ gap: 12 }}>
              <div className="seg-group">
                <div className="seg-label">
                  <span>1. Classification Cache Key</span>
                  <span style={{ fontFamily: 'var(--mono)' }}>
                    {config.cacheMode === 'naive_text' ? 'text only' : 'ctx + hash'}
                  </span>
                </div>
                <div className="seg-control">
                  <button
                    type="button"
                    className={`seg-btn ${config.cacheMode === 'naive_text' ? 'active warn' : ''}`}
                    onClick={() => setConfig({ ...config, cacheMode: 'naive_text' })}
                  >
                    Naive (Item Text)
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${config.cacheMode === 'context_keyed' ? 'active good' : ''}`}
                    onClick={() => setConfig({ ...config, cacheMode: 'context_keyed' })}
                  >
                    Context-Keyed
                  </button>
                </div>
              </div>

              <div className="seg-group">
                <div className="seg-label">
                  <span>2. Ancestor Tag Propagation</span>
                  <span style={{ fontFamily: 'var(--mono)' }}>
                    {config.ancestorMode === 'raw' ? 'unconditional' : '6 guards'}
                  </span>
                </div>
                <div className="seg-control">
                  <button
                    type="button"
                    className={`seg-btn ${config.ancestorMode === 'raw' ? 'active warn' : ''}`}
                    onClick={() => setConfig({ ...config, ancestorMode: 'raw' })}
                  >
                    Raw Tree Climb
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${config.ancestorMode === 'guarded' ? 'active good' : ''}`}
                    onClick={() => setConfig({ ...config, ancestorMode: 'guarded' })}
                  >
                    Guarded Propagation
                  </button>
                </div>
              </div>

              <div className="seg-group">
                <div className="seg-label">
                  <span>3. SME Disambiguation Rulebook</span>
                  <span style={{ fontFamily: 'var(--mono)' }}>{trace.rulebookHash}</span>
                </div>
                <div className="seg-control">
                  <button
                    type="button"
                    className={`seg-btn ${config.rulebookMode === 'baseline' ? 'active warn' : ''}`}
                    onClick={() => setConfig({ ...config, rulebookMode: 'baseline' })}
                  >
                    Baseline (No SME)
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${config.rulebookMode === 'full_sme' ? 'active good' : ''}`}
                    onClick={() => setConfig({ ...config, rulebookMode: 'full_sme' })}
                  >
                    Full SME Rulebook
                  </button>
                </div>
              </div>

              <div className="seg-group">
                <div className="seg-label">
                  <span>4. Tag Retrieval Mode</span>
                  <span style={{ fontFamily: 'var(--mono)' }}>
                    alpha ={' '}
                    {config.retrievalMode === 'bm25_only'
                      ? '0.00'
                      : config.retrievalMode === 'vector_only'
                        ? '1.00'
                        : config.hybridAlpha.toFixed(2)}
                  </span>
                </div>
                <div className="seg-control">
                  <button
                    type="button"
                    className={`seg-btn ${config.retrievalMode === 'bm25_only' ? 'active' : ''}`}
                    onClick={() => setConfig({ ...config, retrievalMode: 'bm25_only' })}
                  >
                    BM25 Only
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
                    Vector Only
                  </button>
                </div>
                {config.retrievalMode === 'hybrid' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <span style={{ fontSize: 11, color: 'var(--ink-subtle)' }}>BM25</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={config.hybridAlpha}
                      onChange={(e) =>
                        setConfig({ ...config, hybridAlpha: Number(e.target.value) })
                      }
                      style={{ flex: 1, accentColor: 'var(--copper)' }}
                      aria-label="Hybrid BM25 vs Semantic weight"
                    />
                    <span style={{ fontSize: 11, color: 'var(--ink-subtle)' }}>Semantic</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Live Cache Store Inspector */}
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">
                  Session Classification Cache ({cacheEntries.length})
                </h2>
                <p className="card-subtitle">
                  Click &quot;Run &amp; Cache&quot; to populate keys and test cross-context reuse.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onClearCache}
                disabled={cacheEntries.length === 0}
              >
                Clear
              </button>
            </div>
            {cacheEntries.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--ink-subtle)' }}>
                Cache empty. Run an item or click &quot;Cache Poisoning: Margarita&quot; above to
                observe key behavior.
              </div>
            ) : (
              <div className="stack" style={{ gap: 6, maxHeight: 160, overflowY: 'auto' }}>
                {cacheEntries.map((entry) => (
                  <div key={entry.key} className="code-box" style={{ fontSize: 11 }}>
                    <div style={{ fontWeight: 600 }}>{entry.key}</div>
                    <div style={{ color: 'var(--ink-muted)', marginTop: 2 }}>
                      Origin: {entry.origin.country} · {entry.origin.section} →{' '}
                      {entry.fields.menuPart} ({entry.finalTags.slice(0, 3).join(', ')})
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Live 5-Stage Trace */}
        <div className="stack">
          {/* Stage 1: Cache Lookup */}
          <div className="stage-card">
            <div className="stage-header">
              <div className="stage-step">
                <span className="stage-num">STAGE 01</span>
                <span>Classification Cache Lookup</span>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {trace.cache.poisoned ? (
                  <span className="pill pill-fail">POISONED CACHE HIT</span>
                ) : trace.cache.hit ? (
                  <span className="pill pill-pass">CACHE HIT (0 LLM calls)</span>
                ) : (
                  <span className="pill pill-neutral">CACHE MISS (5 model calls)</span>
                )}
                <span className="pill pill-mono pill-neutral">
                  ~{trace.telemetry.estimatedLatencyMs} ms
                </span>
              </div>
            </div>
            <div className="code-box">{trace.cache.key}</div>
            {trace.cache.poisoned && trace.cache.poisonedFrom && (
              <div className="alert-banner alert-fail">
                <strong>Cross-context cache poisoning detected.</strong> Naive key{' '}
                <code>{trace.cache.key}</code> reused stored labels from{' '}
                <strong>
                  {trace.cache.poisonedFrom.name} ({trace.cache.poisonedFrom.country} ·{' '}
                  {trace.cache.poisonedFrom.section})
                </strong>{' '}
                for{' '}
                <strong>
                  {input.name} ({input.country} · {input.section})
                </strong>
                . Switch Cache Key to <strong>Context-Keyed</strong> to isolate by country,
                section, and rulebook hash.
              </div>
            )}
          </div>

          {/* Stage 2: 4-Field Classifier + SME Rulebook */}
          <div className="stage-card">
            <div className="stage-header">
              <div className="stage-step">
                <span className="stage-num">STAGE 02</span>
                <span>Four-Field Classifier &amp; SME Rulebook</span>
              </div>
              <span className="pill pill-mono pill-copper">
                {trace.matchedRules.length} SME{' '}
                {trace.matchedRules.length === 1 ? 'rule' : 'rules'} applied
              </span>
            </div>

            <div className="four-fields">
              <div className="field-kv">
                <div className="field-kv-label">Menu Part</div>
                <div className="field-kv-val">{trace.fields.menuPart}</div>
              </div>
              <div className="field-kv">
                <div className="field-kv-label">Item Type</div>
                <div className="field-kv-val">{trace.fields.itemType}</div>
              </div>
              <div className="field-kv">
                <div className="field-kv-label">Day Part</div>
                <div className="field-kv-val">{trace.fields.dayPart}</div>
              </div>
              <div className="field-kv">
                <div className="field-kv-label">Specialty</div>
                <div className="field-kv-val">{trace.fields.specialty}</div>
              </div>
            </div>

            {trace.matchedRules.length > 0 && (
              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {trace.matchedRules.map((rule) => (
                  <div
                    key={rule.id}
                    style={{
                      fontSize: 12,
                      padding: '6px 10px',
                      background: 'var(--copper-soft)',
                      border: '1px solid #e6c6b1',
                      borderRadius: 6,
                    }}
                  >
                    <strong>{rule.title}:</strong> {rule.rationale}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Stage 3: Hybrid Tag Retrieval + Judge */}
          <div className="stage-card">
            <div className="stage-header">
              <div className="stage-step">
                <span className="stage-num">STAGE 03</span>
                <span>Hybrid Taxonomy Retrieval &amp; Judge Verification (186 tags)</span>
              </div>
              <span className="pill pill-mono pill-neutral">
                {trace.keptLeafTags.length} leaves kept
              </span>
            </div>

            {trace.cache.hit ? (
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                Skipped OpenSearch retrieval and LLM judge verification because Stage 01 returned a
                cached classification.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Candidate Tag</th>
                      <th>Facet</th>
                      <th>BM25</th>
                      <th>Semantic</th>
                      <th>Fused</th>
                      <th>Judge Verdict</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trace.candidates.slice(0, 8).map((c) => {
                      const isKeptLeaf = trace.keptLeafTags.includes(c.nodeId);
                      return (
                        <tr key={c.nodeId}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{c.name}</div>
                            {c.matchedTerms.length > 0 && (
                              <div
                                style={{
                                  fontFamily: 'var(--mono)',
                                  fontSize: 10.5,
                                  color: 'var(--ink-subtle)',
                                }}
                              >
                                hits: {c.matchedTerms.join(', ')}
                              </div>
                            )}
                          </td>
                          <td>
                            <span
                              className="pill"
                              style={{
                                background: FACET_META[c.facet].bg,
                                color: FACET_META[c.facet].color,
                              }}
                            >
                              {FACET_META[c.facet].label}
                            </span>
                          </td>
                          <td style={{ fontFamily: 'var(--mono)', fontSize: 11.5 }}>
                            <span className="mini-bar-track">
                              <span
                                className="mini-bar-fill"
                                style={{
                                  width: `${Math.round(c.bm25Score * 100)}%`,
                                  background: '#B5622D',
                                }}
                              />
                            </span>
                            {c.bm25Score.toFixed(2)}
                          </td>
                          <td style={{ fontFamily: 'var(--mono)', fontSize: 11.5 }}>
                            <span className="mini-bar-track">
                              <span
                                className="mini-bar-fill"
                                style={{
                                  width: `${Math.round(c.semanticScore * 100)}%`,
                                  background: '#2F5E82',
                                }}
                              />
                            </span>
                            {c.semanticScore.toFixed(2)}
                          </td>
                          <td style={{ fontFamily: 'var(--mono)', fontWeight: 600 }}>
                            {c.fusedScore.toFixed(2)}
                          </td>
                          <td>
                            <span
                              className={`pill ${
                                isKeptLeaf
                                  ? 'pill-pass'
                                  : c.kept
                                    ? 'pill-neutral'
                                    : 'pill-warn'
                              }`}
                            >
                              {isKeptLeaf ? 'KEPT' : c.kept ? 'SUBSUMED' : 'REJECTED'}
                            </span>
                            <div
                              style={{
                                fontSize: 11,
                                color: 'var(--ink-muted)',
                                marginTop: 2,
                              }}
                            >
                              {c.judgeReason}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Stage 4: Ancestor Tag Propagation */}
          <div className="stage-card">
            <div className="stage-header">
              <div className="stage-step">
                <span className="stage-num">STAGE 04</span>
                <span>Ancestor Tag Propagation &amp; Contradiction Guard</span>
              </div>
              <span
                className={`pill ${
                  trace.contradictions.length > 0
                    ? 'pill-fail'
                    : trace.blockedAncestors.length > 0
                      ? 'pill-pass'
                      : 'pill-neutral'
                }`}
              >
                {trace.contradictions.length > 0
                  ? `${trace.contradictions.length} contradiction(s)`
                  : trace.blockedAncestors.length > 0
                    ? `${trace.blockedAncestors.length} contradictory ancestor(s) blocked`
                    : `${trace.finalTags.length} final tags clean`}
              </span>
            </div>

            <div className="stack" style={{ gap: 10 }}>
              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: 'var(--ink-subtle)',
                    textTransform: 'uppercase',
                    marginBottom: 5,
                  }}
                >
                  Final Emitted Tags ({trace.finalTags.length})
                </div>
                <div className="tag-row">
                  {trace.finalTags.map((id) => {
                    const node = getTaxonomyNode(id);
                    const isLeaf = trace.keptLeafTags.includes(id);
                    const isBad = trace.propagationSteps.some(
                      (s) =>
                        s.ancestorId === id && s.status === 'contradiction_warning',
                    );
                    return (
                      <span
                        key={id}
                        className={`pill ${
                          isBad ? 'pill-fail' : isLeaf ? 'pill-copper' : 'pill-pass'
                        }`}
                      >
                        {node?.name ?? id}
                        <span style={{ opacity: 0.72, fontSize: 10 }}>
                          {isBad ? 'contradiction' : isLeaf ? 'leaf' : 'ancestor'}
                        </span>
                      </span>
                    );
                  })}
                  {trace.blockedAncestors.map((b) => {
                    const node = getTaxonomyNode(b.ancestorId);
                    return (
                      <span
                        key={`blk-${b.leafId}-${b.ancestorId}`}
                        className="pill pill-neutral"
                        style={{ textDecoration: 'line-through', opacity: 0.85 }}
                        title={b.reason}
                      >
                        ✕ {node?.name ?? b.ancestorId} (blocked)
                      </span>
                    );
                  })}
                </div>
              </div>

              {trace.contradictions.length > 0 && (
                <div className="alert-banner alert-fail">
                  {trace.contradictions.map((c, idx) => (
                    <div key={idx}>{c}</div>
                  ))}
                </div>
              )}

              {trace.blockedAncestors.length > 0 && trace.contradictions.length === 0 && (
                <div className="alert-banner alert-pass">
                  {trace.blockedAncestors.map((b, idx) => (
                    <div key={idx}>
                      <strong>Guard applied:</strong> {b.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Stage 5: Live 186-Node 2D Embedding Map */}
          <div className="stage-card">
            <div className="stage-header">
              <div className="stage-step">
                <span className="stage-num">STAGE 05</span>
                <span>2D Taxonomy Embedding Projection</span>
              </div>
              <span className="pill pill-mono pill-neutral">
                {ALL_PRESET_ITEMS.length} presets · 186 live tags
              </span>
            </div>
            <EmbeddingMap trace={trace} height={340} />
          </div>
        </div>
      </div>
    </div>
  );
};
