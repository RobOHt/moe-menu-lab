import React, { useMemo, useState } from 'react';
import {
  FACET_META,
  FACET_ORDER,
  getAncestorPathNames,
  TAXONOMY_BY_ID,
  TAXONOMY_NODES,
} from '../data/taxonomy';
import type { FacetId, PipelineTrace, TaxonomyNode } from '../types';

interface EmbeddingMapProps {
  trace?: PipelineTrace;
  focusNodeId?: string | null;
  onSelectNode?: (nodeId: string) => void;
  height?: number;
}

const WIDTH = 680;
const HEIGHT = 370;
const PAD = 28;

function toSvgX(x: number): number {
  return PAD + x * (WIDTH - PAD * 2);
}

function toSvgY(y: number): number {
  return PAD + y * (HEIGHT - PAD * 2);
}

export const EmbeddingMap: React.FC<EmbeddingMapProps> = ({
  trace,
  focusNodeId,
  onSelectNode,
  height = 360,
}) => {
  const [facetFilter, setFacetFilter] = useState<FacetId | 'all'>('all');
  const [zoom, setZoom] = useState<number>(1);
  const [hovered, setHovered] = useState<{
    node: TaxonomyNode;
    clientX: number;
    clientY: number;
  } | null>(null);

  const keptSet = useMemo(() => new Set(trace?.keptLeafTags ?? []), [trace]);
  const propSet = useMemo(() => new Set(trace?.propagatedAncestors ?? []), [trace]);
  const blockedSet = useMemo(
    () => new Set((trace?.blockedAncestors ?? []).map((b) => b.ancestorId)),
    [trace],
  );
  const contradictionSet = useMemo(
    () =>
      new Set(
        (trace?.propagationSteps ?? [])
          .filter((s) => s.status === 'contradiction_warning')
          .map((s) => s.ancestorId),
      ),
    [trace],
  );
  const candidateSet = useMemo(
    () => new Set((trace?.candidates ?? []).slice(0, 8).map((c) => c.nodeId)),
    [trace],
  );

  const viewBox = useMemo(() => {
    if (zoom <= 1.01) return `0 0 ${WIDTH} ${HEIGHT}`;
    const focusNode = focusNodeId ? TAXONOMY_BY_ID[focusNodeId] : undefined;
    const cx = focusNode
      ? toSvgX(focusNode.x)
      : trace?.projectedPoint
        ? toSvgX(trace.projectedPoint.x)
        : WIDTH / 2;
    const cy = focusNode
      ? toSvgY(focusNode.y)
      : trace?.projectedPoint
        ? toSvgY(trace.projectedPoint.y)
        : HEIGHT / 2;
    const vw = WIDTH / zoom;
    const vh = HEIGHT / zoom;
    const vx = Math.min(Math.max(0, cx - vw / 2), WIDTH - vw);
    const vy = Math.min(Math.max(0, cy - vh / 2), HEIGHT - vh);
    return `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`;
  }, [zoom, focusNodeId, trace]);

  const edges = useMemo(() => {
    if (!trace) return [];
    return trace.propagationSteps
      .map((step) => {
        const from = TAXONOMY_BY_ID[step.leafId];
        const to = TAXONOMY_BY_ID[step.ancestorId];
        if (!from || !to) return null;
        return { step, from, to };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [trace]);

  const labelNodes = useMemo(() => {
    const ids = new Set<string>();
    if (focusNodeId) ids.add(focusNodeId);
    for (const id of keptSet) ids.add(id);
    for (const id of propSet) ids.add(id);
    for (const id of blockedSet) ids.add(id);
    for (const id of contradictionSet) ids.add(id);
    if (ids.size === 0) {
      // Anchor labels when browsing passively
      ['pizza', 'italian', 'vegan', 'vegetarian', 'cocktails', 'mocktails', 'iced-frozen-coffee', 'hot-drinks', 'stir-fry', 'meat-dishes', 'pie', 'desserts'].forEach((id) =>
        ids.add(id),
      );
    }
    return [...ids]
      .map((id) => TAXONOMY_BY_ID[id])
      .filter((n): n is TaxonomyNode => Boolean(n))
      .slice(0, 14);
  }, [focusNodeId, keptSet, propSet, blockedSet, contradictionSet]);

  const placedLabels = useMemo(() => {
    const scale = Math.sqrt(zoom);
    const charW = 6.0 / scale;
    const boxH = 13.0 / scale;
    const boxes: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const placed: {
      node: TaxonomyNode;
      x: number;
      y: number;
      anchor: 'start' | 'end' | 'middle';
      text: string;
      isRed: boolean;
      isBold: boolean;
    }[] = [];

    const ordered = [...labelNodes].sort((a, b) => {
      const score = (n: TaxonomyNode) =>
        (blockedSet.has(n.id) || contradictionSet.has(n.id) ? 3 : 0) +
        (keptSet.has(n.id) ? 2 : 0) +
        (focusNodeId === n.id ? 2 : 0);
      return score(b) - score(a);
    });

    for (const node of ordered) {
      const cx = toSvgX(node.x);
      const cy = toSvgY(node.y);
      const isRed = blockedSet.has(node.id) || contradictionSet.has(node.id);
      const text = blockedSet.has(node.id) ? `✕ ${node.name}` : node.name;
      const w = text.length * charW + 8 / scale;
      const gap = 8 / scale;

      const candidates: {
        x: number;
        y: number;
        anchor: 'start' | 'end' | 'middle';
        x0: number;
        x1: number;
        y0: number;
        y1: number;
      }[] = [
        {
          x: cx + gap,
          y: cy + 3.5 / scale,
          anchor: 'start',
          x0: cx + gap,
          x1: cx + gap + w,
          y0: cy - boxH * 0.65,
          y1: cy + boxH * 0.45,
        },
        {
          x: cx - gap,
          y: cy + 3.5 / scale,
          anchor: 'end',
          x0: cx - gap - w,
          x1: cx - gap,
          y0: cy - boxH * 0.65,
          y1: cy + boxH * 0.45,
        },
        {
          x: cx,
          y: cy - 10 / scale,
          anchor: 'middle',
          x0: cx - w / 2,
          x1: cx + w / 2,
          y0: cy - 10 / scale - boxH,
          y1: cy - 10 / scale,
        },
        {
          x: cx,
          y: cy + 16 / scale,
          anchor: 'middle',
          x0: cx - w / 2,
          x1: cx + w / 2,
          y0: cy + 16 / scale - boxH,
          y1: cy + 16 / scale,
        },
      ];

      for (const cand of candidates) {
        const inside =
          cand.x0 >= 4 && cand.x1 <= WIDTH - 4 && cand.y0 >= 4 && cand.y1 <= HEIGHT - 4;
        const collides = boxes.some(
          (b) => cand.x0 < b.x1 && cand.x1 > b.x0 && cand.y0 < b.y1 && cand.y1 > b.y0,
        );
        if (inside && !collides) {
          boxes.push({ x0: cand.x0, x1: cand.x1, y0: cand.y0, y1: cand.y1 });
          placed.push({
            node,
            x: cand.x,
            y: cand.y,
            anchor: cand.anchor,
            text,
            isRed,
            isBold: keptSet.has(node.id) || isRed,
          });
          break;
        }
      }
    }
    return placed;
  }, [labelNodes, zoom, blockedSet, contradictionSet, keptSet, focusNodeId]);

  return (
    <div className="map-frame">
      <div className="map-toolbar">
        <div className="tag-row">
          <button
            type="button"
            className={`btn btn-sm ${facetFilter === 'all' ? 'btn-primary' : ''}`}
            onClick={() => setFacetFilter('all')}
          >
            All (186)
          </button>
          {FACET_ORDER.map((fid) => (
            <button
              key={fid}
              type="button"
              className={`btn btn-sm ${facetFilter === fid ? 'btn-primary' : ''}`}
              onClick={() => setFacetFilter(facetFilter === fid ? 'all' : fid)}
            >
              <span
                className="legend-swatch"
                style={{ background: FACET_META[fid].color }}
              />
              {FACET_META[fid].label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setZoom((z) => Math.min(4, Number((z * 1.4).toFixed(2))))}
            aria-label="Zoom in embedding map"
          >
            +
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setZoom((z) => Math.max(1, Number((z / 1.4).toFixed(2))))}
            disabled={zoom <= 1.01}
            aria-label="Zoom out embedding map"
          >
            -
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setZoom(1)}
            disabled={zoom <= 1.01}
          >
            Fit
          </button>
        </div>
      </div>

      <div style={{ position: 'relative' }}>
        <svg
          viewBox={viewBox}
          style={{ width: '100%', height, display: 'block', background: '#FAF7F0' }}
          role="img"
          aria-label="186-node food taxonomy 2D embedding map"
        >
          {/* Subtle coordinate grid */}
          {[0.25, 0.5, 0.75].map((t) => (
            <g key={t} opacity={0.35}>
              <line
                x1={toSvgX(t)}
                y1={PAD / 2}
                x2={toSvgX(t)}
                y2={HEIGHT - PAD / 2}
                stroke="#D9D1C0"
                strokeDasharray="3 4"
                strokeWidth={1 / zoom}
              />
              <line
                x1={PAD / 2}
                y1={toSvgY(t)}
                x2={WIDTH - PAD / 2}
                y2={toSvgY(t)}
                stroke="#D9D1C0"
                strokeDasharray="3 4"
                strokeWidth={1 / zoom}
              />
            </g>
          ))}

          {/* Propagation edges */}
          {edges.map(({ step, from, to }, idx) => {
            const color =
              step.status === 'blocked_by_guard'
                ? '#B23729'
                : step.status === 'contradiction_warning'
                  ? '#B23729'
                  : '#256847';
            return (
              <line
                key={`${step.leafId}-${step.ancestorId}-${idx}`}
                x1={toSvgX(from.x)}
                y1={toSvgY(from.y)}
                x2={toSvgX(to.x)}
                y2={toSvgY(to.y)}
                stroke={color}
                strokeWidth={(step.status === 'added' ? 1.5 : 2) / zoom}
                strokeDasharray={step.status === 'added' ? '4 3' : '3 2'}
                opacity={0.85}
              />
            );
          })}

          {/* All 186 real taxonomy points */}
          {TAXONOMY_NODES.map((node) => {
            const cx = toSvgX(node.x);
            const cy = toSvgY(node.y);
            const isKept = keptSet.has(node.id);
            const isProp = propSet.has(node.id);
            const isBlocked = blockedSet.has(node.id);
            const isContra = contradictionSet.has(node.id);
            const isCand = candidateSet.has(node.id);
            const isFocus = focusNodeId === node.id;
            const matchesFacet = facetFilter === 'all' || node.facet === facetFilter;

            const hasTraceHighlights =
              Boolean(trace) &&
              (keptSet.size > 0 || propSet.size > 0 || blockedSet.size > 0);
            const dimmed =
              !matchesFacet ||
              (hasTraceHighlights &&
                !isKept &&
                !isProp &&
                !isBlocked &&
                !isContra &&
                !isCand &&
                !isFocus);

            let radius = 3.8 / Math.sqrt(zoom);
            let fill = FACET_META[node.facet].color;
            let stroke = '#FCFBF8';
            let strokeWidth = 1 / Math.sqrt(zoom);

            if (isKept) {
              radius = 6.2 / Math.sqrt(zoom);
              stroke = '#1D1C1A';
              strokeWidth = 2 / Math.sqrt(zoom);
            } else if (isContra || isBlocked) {
              radius = 6.2 / Math.sqrt(zoom);
              fill = '#B23729';
              stroke = '#FFF';
              strokeWidth = 2 / Math.sqrt(zoom);
            } else if (isProp) {
              radius = 5.4 / Math.sqrt(zoom);
              fill = '#256847';
              stroke = '#FFF';
              strokeWidth = 1.8 / Math.sqrt(zoom);
            } else if (isFocus) {
              radius = 6.4 / Math.sqrt(zoom);
              stroke = '#B5622D';
              strokeWidth = 2.4 / Math.sqrt(zoom);
            }

            return (
              <circle
                key={node.id}
                cx={cx}
                cy={cy}
                r={radius}
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                opacity={dimmed ? 0.2 : 0.96}
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectNode?.(node.id)}
                onMouseEnter={(e) => {
                  const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                  if (!rect) return;
                  setHovered({
                    node,
                    clientX: e.clientX - rect.left,
                    clientY: e.clientY - rect.top,
                  });
                }}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}

          {/* Query projected centroid */}
          {trace?.projectedPoint && (
            <g>
              <circle
                cx={toSvgX(trace.projectedPoint.x)}
                cy={toSvgY(trace.projectedPoint.y)}
                r={9 / Math.sqrt(zoom)}
                fill="none"
                stroke="#B5622D"
                strokeWidth={2 / Math.sqrt(zoom)}
                strokeDasharray="2 2"
              />
              <circle
                cx={toSvgX(trace.projectedPoint.x)}
                cy={toSvgY(trace.projectedPoint.y)}
                r={3 / Math.sqrt(zoom)}
                fill="#B5622D"
              />
            </g>
          )}

          {/* Collision-free labels for active / highlighted nodes */}
          {placedLabels.map((lbl) => (
            <text
              key={`lbl-${lbl.node.id}`}
              x={lbl.x}
              y={lbl.y}
              textAnchor={lbl.anchor}
              fontSize={10.5 / Math.sqrt(zoom)}
              fontWeight={lbl.isBold ? 700 : 500}
              fill={lbl.isRed ? '#9E2418' : '#1D1C1A'}
              style={{
                pointerEvents: 'none',
                paintOrder: 'stroke',
                stroke: '#FAF7F0',
                strokeWidth: 3 / Math.sqrt(zoom),
              }}
            >
              {lbl.text}
            </text>
          ))}
        </svg>

        {hovered && (
          <div
            className="map-tooltip"
            style={{
              left: Math.min(hovered.clientX + 12, 420),
              top: Math.max(hovered.clientY - 58, 8),
            }}
          >
            <div style={{ fontWeight: 600 }}>{hovered.node.name}</div>
            <div style={{ color: '#d9d2c5', fontSize: 11, marginTop: 2 }}>
              {getAncestorPathNames(hovered.node.id).join(' › ')}
            </div>
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 10.5,
                color: '#e6b796',
                marginTop: 3,
              }}
            >
              {FACET_META[hovered.node.facet].label} · ({hovered.node.x.toFixed(3)},{' '}
              {hovered.node.y.toFixed(3)})
            </div>
          </div>
        )}
      </div>

      <div className="map-toolbar" style={{ borderTop: '1px solid var(--border)', borderBottom: 'none' }}>
        <div className="map-legend">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#B5622D' }} />
            Query centroid
          </span>
          <span className="legend-item">
            <span
              className="legend-swatch"
              style={{ background: '#6E4C85', border: '2px solid #1D1C1A' }}
            />
            Kept leaf tag
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#256847' }} />
            Valid ancestor
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#B23729' }} />
            Blocked / contradictory ancestor
          </span>
        </div>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--ink-subtle)' }}>
          Exact #tx-data coordinates (186 nodes)
        </span>
      </div>
    </div>
  );
};
