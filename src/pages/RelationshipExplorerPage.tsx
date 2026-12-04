import { useEffect, useMemo, useRef, useState } from 'react';
import cytoscape from 'cytoscape';
import type { Core, LayoutOptions } from 'cytoscape';
import { Maximize2, RefreshCw, ZoomIn, ZoomOut } from 'lucide-react';
import { EntityType, GraphEdge, GraphNode } from '../types/sentinel';
import { DataPanel } from '../components/ui/DataPanel';
import { PageHeader } from '../components/ui/PageHeader';
import { SeverityMarker } from '../components/ui/SeverityMarker';

interface RelationshipExplorerPageProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

const ENTITY_COLORS: Record<EntityType, string> = {
  user: '#38BDF8',
  host: '#34D399',
  ip: '#A78BFA',
  indicator: '#EF4444',
  event: '#F97316',
  resource: '#FBBF24',
};

const ENTITY_SHAPES: Record<EntityType, string> = {
  user: 'ellipse',
  host: 'round-rectangle',
  ip: 'diamond',
  indicator: 'hexagon',
  event: 'rectangle',
  resource: 'barrel',
};

export function RelationshipExplorerPage({ nodes, edges }: RelationshipExplorerPageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<Core | null>(null);

  const [layoutMode, setLayoutMode] = useState<'cose' | 'breadthfirst' | 'circle'>('cose');
  const [typeFilter, setTypeFilter] = useState<EntityType | 'all'>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string>(nodes[0]?.id ?? '');
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  const visibleNodes = useMemo(
    () => (typeFilter === 'all' ? nodes : nodes.filter((n) => n.type === typeFilter)),
    [nodes, typeFilter],
  );

  const visibleEdges = useMemo(() => {
    const ids = new Set(visibleNodes.map((n) => n.id));
    return edges.filter((e) => ids.has(e.source) && ids.has(e.target));
  }, [edges, visibleNodes]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const cy = cytoscape({
      container,
      elements: [
        ...visibleNodes.map((n) => ({
          data: {
            id: n.id,
            label: n.label,
            entityType: n.type,
            color: ENTITY_COLORS[n.type],
            shape: ENTITY_SHAPES[n.type],
          },
        })),
        ...visibleEdges.map((e) => ({
          data: {
            id: e.id,
            source: e.source,
            target: e.target,
            label: e.label,
          },
        })),
      ],
      style: [
        {
          selector: 'node',
          style: {
            label: 'data(label)',
            'background-color': '#141B29',
            'border-width': 2,
            'border-color': 'data(color)',
            shape: 'data(shape)' as unknown as cytoscape.Css.NodeShape,
            width: 34,
            height: 34,
            color: '#E2E8F0',
            'font-size': '10px',
            'font-family': 'JetBrains Mono, monospace',
            'text-valign': 'bottom',
            'text-margin-y': 6,
            'text-background-color': '#0B0E14',
            'text-background-opacity': 0.85,
            'text-background-padding': '2px',
          },
        },
        {
          selector: 'node:selected',
          style: {
            'border-width': 3,
            'border-color': '#38BDF8',
            'background-color': '#1C2A42',
          },
        },
        {
          selector: 'edge',
          style: {
            width: 1.5,
            'line-color': '#334155',
            'target-arrow-color': '#475569',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            label: 'data(label)',
            'font-size': '9px',
            'font-family': 'JetBrains Mono, monospace',
            color: '#94A3B8',
            'text-background-color': '#0B0E14',
            'text-background-opacity': 0.85,
            'text-background-padding': '2px',
          },
        },
        {
          selector: 'edge:selected',
          style: {
            width: 2.5,
            'line-color': '#38BDF8',
            'target-arrow-color': '#38BDF8',
            color: '#E0F2FE',
          },
        },
      ],
      layout: {
        name: layoutMode,
        animate: false,
        padding: 36,
      } as LayoutOptions,
      minZoom: 0.4,
      maxZoom: 2.2,
    });

    cy.on('tap', 'node', (evt) => {
      setSelectedNodeId(evt.target.id());
      setSelectedEdgeId(null);
    });

    cy.on('tap', 'edge', (evt) => {
      setSelectedEdgeId(evt.target.id());
    });

    cyRef.current = cy;

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [visibleNodes, visibleEdges, layoutMode]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId],
  );

  const selectedEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) ?? null,
    [edges, selectedEdgeId],
  );

  const connectedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return edges.filter((e) => e.source === selectedNode.id || e.target === selectedNode.id);
  }, [edges, selectedNode]);

  const handleZoom = (delta: number) => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.zoom({
      level: cy.zoom() * delta,
      renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
    });
  };

  const handleFit = () => {
    cyRef.current?.fit(undefined, 36);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Relationship Explorer"
        subtitle="Interactive entity graph mapping connections between users, endpoints, indicators, cloud resources, and events."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter entity type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as EntityType | 'all')}
              className="h-8 px-2.5 bg-[#11151E] border border-[#1E2636] rounded text-xs text-slate-200 cursor-pointer"
            >
              <option value="all">All Entity Types</option>
              <option value="user">Users</option>
              <option value="host">Hosts</option>
              <option value="indicator">Indicators</option>
              <option value="resource">Resources</option>
              <option value="event">Events</option>
            </select>

            <div className="flex items-center bg-[#11151E] border border-[#1E2636] rounded p-0.5">
              {(['cose', 'breadthfirst', 'circle'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setLayoutMode(mode)}
                  className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer ${
                    layoutMode === mode
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode === 'cose' ? 'Force' : mode === 'breadthfirst' ? 'Hierarchy' : 'Circle'}
                </button>
              ))}
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <DataPanel
          title="Entity Link Graph"
          subtitle={`${visibleNodes.length} nodes · ${visibleEdges.length} relationships`}
          headerAction={
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleZoom(1.2)}
                aria-label="Zoom in"
                className="p-1.5 rounded bg-[#0B0E14] border border-[#1E2636] text-slate-300 hover:text-slate-100 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleZoom(0.8)}
                aria-label="Zoom out"
                className="p-1.5 rounded bg-[#0B0E14] border border-[#1E2636] text-slate-300 hover:text-slate-100 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleFit}
                aria-label="Fit graph to view"
                className="p-1.5 rounded bg-[#0B0E14] border border-[#1E2636] text-slate-300 hover:text-slate-100 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => cyRef.current?.layout({ name: layoutMode, animate: false, padding: 36 } as LayoutOptions).run()}
                aria-label="Re-run layout"
                className="p-1.5 rounded bg-[#0B0E14] border border-[#1E2636] text-slate-300 hover:text-slate-100 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          }
          className="xl:col-span-8"
          noPadding
        >
          <div className="relative bg-[#0B0E14]">
            <div ref={containerRef} className="w-full h-[520px]" />

            {/* Compact legend */}
            <div className="px-4 py-2.5 border-t border-[#1E2636] bg-[#11151E] flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-400">
              {(['user', 'host', 'indicator', 'resource', 'event'] as EntityType[]).map((t) => (
                <div key={t} className="flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-[2px] inline-block"
                    style={{ backgroundColor: ENTITY_COLORS[t] }}
                    aria-hidden="true"
                  />
                  <span className="capitalize">{t}</span>
                </div>
              ))}
            </div>
          </div>
        </DataPanel>

        {/* Selection Inspector */}
        <DataPanel
          title={
            selectedEdge
              ? `Relationship: ${selectedEdge.label}`
              : selectedNode
                ? selectedNode.label
                : 'Entity Inspector'
          }
          subtitle={
            selectedEdge
              ? `Observed at ${selectedEdge.timestamp}`
              : selectedNode
                ? `${selectedNode.type.toUpperCase()} · ${selectedNode.subtitle}`
                : 'Select a node or edge on the canvas'
          }
          className="xl:col-span-4"
        >
          {selectedEdge ? (
            <div className="space-y-3 text-xs">
              <div className="p-3 bg-[#0B0E14] border border-[#1E2636] rounded space-y-2">
                <div>
                  <span className="text-slate-500">Source Node: </span>
                  <span className="font-mono text-slate-200">
                    {nodes.find((n) => n.id === selectedEdge.source)?.label}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Relation: </span>
                  <span className="font-mono text-sky-400">{selectedEdge.label}</span>
                </div>
                <div>
                  <span className="text-slate-500">Target Node: </span>
                  <span className="font-mono text-slate-200">
                    {nodes.find((n) => n.id === selectedEdge.target)?.label}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Timestamp: </span>
                  <span className="font-mono text-slate-300">{selectedEdge.timestamp}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEdgeId(null)}
                className="text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                Return to node attributes
              </button>
            </div>
          ) : selectedNode ? (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <SeverityMarker severity={selectedNode.severity} />
                <span className="font-mono text-[11px] text-slate-400">{selectedNode.id}</span>
              </div>

              <div className="bg-[#0B0E14] border border-[#1E2636] rounded divide-y divide-[#1E2636]">
                {Object.entries(selectedNode.attributes).map(([k, v]) => (
                  <div key={k} className="px-3 py-2 flex items-center justify-between gap-3">
                    <span className="text-slate-400">{k}</span>
                    <span className="font-mono text-slate-200 text-right">{v}</span>
                  </div>
                ))}
              </div>

              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-2">
                  Connected Edges ({connectedEdges.length})
                </div>
                <div className="space-y-1.5">
                  {connectedEdges.map((edge) => {
                    const isSource = edge.source === selectedNode.id;
                    const peerId = isSource ? edge.target : edge.source;
                    const peer = nodes.find((n) => n.id === peerId);
                    return (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => {
                          if (peer) setSelectedNodeId(peer.id);
                        }}
                        className="w-full text-left px-3 py-2 rounded bg-[#0B0E14] border border-[#1E2636] hover:border-[#2B374D] transition-colors cursor-pointer"
                      >
                        <div className="font-mono text-[11px] text-sky-400">
                          {isSource ? `→ ${edge.label}` : `← ${edge.label}`}
                        </div>
                        <div className="text-xs text-slate-200 truncate mt-0.5">
                          {peer?.label ?? peerId}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Click any node or edge in the Cytoscape graph to inspect attributes and linked entities.
            </p>
          )}
        </DataPanel>
      </div>
    </div>
  );
}
