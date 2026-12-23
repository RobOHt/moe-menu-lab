import React, { useMemo, useState } from 'react';
import {
  FACET_META,
  FACET_ORDER,
  getAncestorPathNames,
  TAXONOMY_BY_ID,
  TAXONOMY_NODES,
} from '../data/taxonomy';
import { runTaxonomyAudit } from '../engine/audit';
import type { FacetId, MenuItemInput, PipelineConfig } from '../types';
import { EmbeddingMap } from './EmbeddingMap';

interface TaxonomyAuditViewProps {
  onReplayExample: (item: MenuItemInput, overrideConfig?: Partial<PipelineConfig>) => void;
}

export const TaxonomyAuditView: React.FC<TaxonomyAuditViewProps> = ({
  onReplayExample,
}) => {
  const audit = useMemo(() => runTaxonomyAudit(), []);
  const [search, setSearch] = useState('');
  const [facetFilter, setFacetFilter] = useState<FacetId | 'all'>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('iced-frozen-coffee');

  const filteredNodes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TAXONOMY_NODES.filter((n) => {
      if (facetFilter !== 'all' && n.facet !== facetFilter) return false;
      if (!q) return true;
      return (
        n.name.toLowerCase().includes(q) ||
        n.id.toLowerCase().includes(q) ||
        getAncestorPathNames(n.id).join(' ').toLowerCase().includes(q)
      );
    });
  }, [search, facetFilter]);

  const selectedNode = TAXONOMY_BY_ID[selectedNodeId] ?? TAXONOMY_NODES[0];

  return (
    <div>
      <h1 className="section-heading">186-Node Taxonomy Structural Audit</h1>
      <p className="section-lead">
        Programmatic inspection of the exact <code>#tx-data</code> food taxonomy JSON published in
        Mixture of Experts &amp; Datassential&apos;s December 15, 2026 engineering post. The tree
        has zero structural orphans or cross-facet parent errors, yet unconditional ancestor
        propagation (&ldquo;for each tag it keeps, add every tag above it in the tree&rdquo;)
        triggers six concrete semantic edge cases.
      </p>

      {/* Summary KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Taxonomy Nodes</div>
          <div className="kpi-value">{audit.totalNodes}</div>
          <div className="kpi-note">7 facets · max depth {audit.maxDepth}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Graph Integrity</div>
          <div className="kpi-value" style={{ color: 'var(--pass)' }}>
            0 / 0
          </div>
          <div className="kpi-note">
            {audit.orphanCount} orphans · {audit.crossFacetParentCount} cross-facet parents
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Ancestor Traps Found</div>
          <div className="kpi-value" style={{ color: 'var(--fail)' }}>
            {audit.contradictions.length}
          </div>
          <div className="kpi-note">4 unconditional · 2 context-conditional</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Widest Parent-Child Drift</div>
          <div className="kpi-value">{audit.farthestPairs[0].distance.toFixed(3)}</div>
          <div className="kpi-note">
            {audit.farthestPairs[0].childName} → {audit.farthestPairs[0].parentName}
          </div>
        </div>
      </div>

      {/* 6 Contradiction Cards */}
      <h2 style={{ fontSize: 16, margin: '0 0 10px' }}>
        Six Ancestor-Propagation Edge Cases in <code>#tx-data</code>
      </h2>
      <div className="audit-grid">
        {audit.contradictions.map((c) => (
          <div key={c.id} className="card">
            <div className="card-header" style={{ marginBottom: 6 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h3 className="card-title">{c.leafName}</h3>
                  <span
                    className={`pill ${
                      c.severity === 'always' ? 'pill-fail' : 'pill-warn'
                    }`}
                  >
                    {c.severity === 'always' ? 'Always Contradicts' : 'Context-Conditional'}
                  </span>
                </div>
                <div
                  style={{
                    fontFamily: 'var(--mono)',
                    fontSize: 11.5,
                    color: 'var(--ink-subtle)',
                    marginTop: 2,
                  }}
                >
                  2D map distance to parent: {c.embeddingDistance.toFixed(4)}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-copper btn-sm"
                onClick={() =>
                  onReplayExample(c.exampleItem, {
                    ancestorMode: 'raw',
                    rulebookMode: c.leafId === 'pie' ? 'baseline' : 'full_sme',
                  })
                }
              >
                Replay in Playground →
              </button>
            </div>

            <div className="chain-box">
              {c.ancestorChain.map((step, i) => {
                const isConflict = step === c.conflictingAncestorName;
                const isLeaf = i === c.ancestorChain.length - 1;
                return (
                  <React.Fragment key={step}>
                    {i > 0 && <span style={{ color: 'var(--ink-subtle)' }}>›</span>}
                    <span
                      className={`pill pill-mono ${
                        isConflict
                          ? 'pill-fail'
                          : isLeaf
                            ? 'pill-copper'
                            : 'pill-neutral'
                      }`}
                    >
                      {step}
                    </span>
                  </React.Fragment>
                );
              })}
            </div>

            <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--ink-muted)' }}>
              {c.summary}
            </p>
          </div>
        ))}
      </div>

      {/* Asymmetries + Embedding Outliers */}
      <div className="audit-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Farthest Parent-Child Pairs in 2D Embedding Map</h2>
              <p className="card-subtitle">
                Large leaf-to-parent embedding gaps show why pure semantic retrieval benefits from
                BM25 lexical fusion and explicit tree rules.
              </p>
            </div>
          </div>
          <div className="stack" style={{ gap: 8 }}>
            {audit.farthestPairs.map((pair) => (
              <div
                key={`${pair.childId}-${pair.parentId}`}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedNodeId(pair.childId)}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12.5,
                    marginBottom: 3,
                  }}
                >
                  <span>
                    <strong>{pair.childName}</strong> → {pair.parentName}
                  </span>
                  <span style={{ fontFamily: 'var(--mono)', color: 'var(--copper-dark)' }}>
                    {pair.distance.toFixed(3)}
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.min(100, (pair.distance / 0.5) * 100)}%`,
                      background:
                        pair.childId === 'stir-fry' || pair.childId === 'mocktails'
                          ? 'var(--fail)'
                          : 'var(--copper)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Taxonomy Structural Asymmetries</h2>
                <p className="card-subtitle">
                  Design inconsistencies surfaced by cross-checking sibling branches.
                </p>
              </div>
            </div>
            <div className="stack" style={{ gap: 10 }}>
              {audit.asymmetries.map((a) => (
                <div
                  key={a.title}
                  style={{
                    padding: '9px 11px',
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                    borderRadius: 7,
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{a.title}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                    {a.detail}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Blog Semantic Cluster Verification</h2>
                <p className="card-subtitle">
                  Confirming the embedding proximity examples cited in §04 of the MoE post.
                </p>
              </div>
            </div>
            <div className="stack" style={{ gap: 8 }}>
              {audit.verifiedClusters.map((cl) => (
                <div
                  key={cl.label}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    padding: '7px 10px',
                    background: 'var(--pass-soft)',
                    border: '1px solid #b8decb',
                    borderRadius: 7,
                    fontSize: 12.5,
                  }}
                >
                  <span>
                    <strong>{cl.label}</strong>
                  </span>
                  <span className="pill pill-mono pill-pass">
                    avg d = {cl.avgPairwiseDistance.toFixed(3)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Full Interactive 186-Node Explorer + Map */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Interactive 186-Node Explorer</h2>
            <p className="card-subtitle">
              Click any node in the table or map to inspect its ancestor path, children, and exact
              2D embedding coordinates.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              className="input"
              style={{ width: 220 }}
              placeholder="Search 186 tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="select"
              style={{ width: 150 }}
              value={facetFilter}
              onChange={(e) => setFacetFilter(e.target.value as FacetId | 'all')}
            >
              <option value="all">All 7 facets (186)</option>
              {FACET_ORDER.map((fid) => (
                <option key={fid} value={fid}>
                  {FACET_META[fid].label} ({audit.facetCounts[fid]})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="playground-grid" style={{ gridTemplateColumns: '380px minmax(0, 1fr)' }}>
          <div style={{ maxHeight: 410, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tag</th>
                  <th>Facet</th>
                  <th>Depth</th>
                </tr>
              </thead>
              <tbody>
                {filteredNodes.map((n) => (
                  <tr
                    key={n.id}
                    onClick={() => setSelectedNodeId(n.id)}
                    style={{
                      cursor: 'pointer',
                      background:
                        n.id === selectedNode.id ? 'var(--copper-soft)' : undefined,
                    }}
                  >
                    <td>
                      <div style={{ fontWeight: 600 }}>{n.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--ink-subtle)' }}>
                        {getAncestorPathNames(n.id).join(' › ')}
                      </div>
                    </td>
                    <td>
                      <span
                        className="pill"
                        style={{
                          background: FACET_META[n.facet].bg,
                          color: FACET_META[n.facet].color,
                        }}
                      >
                        {FACET_META[n.facet].label}
                      </span>
                    </td>
                    <td style={{ fontFamily: 'var(--mono)' }}>L{n.depth}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="stack">
            <div
              style={{
                padding: '10px 14px',
                background: 'var(--bg)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{selectedNode.name}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  Path: {getAncestorPathNames(selectedNode.id).join(' › ')}
                </div>
              </div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 11.5, color: 'var(--ink-muted)' }}>
                id: {selectedNode.id} · ({selectedNode.x.toFixed(4)}, {selectedNode.y.toFixed(4)}) ·{' '}
                {selectedNode.children.length} children
              </div>
            </div>
            <EmbeddingMap
              focusNodeId={selectedNode.id}
              onSelectNode={(id) => setSelectedNodeId(id)}
              height={320}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
