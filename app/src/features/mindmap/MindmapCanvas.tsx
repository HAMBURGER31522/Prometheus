import "@xyflow/react/dist/style.css";

import {
  Background, BackgroundVariant, Controls, Handle, type Node, type NodeProps, Position,
  ReactFlow, ReactFlowProvider, useReactFlow,
} from "@xyflow/react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import type { MindmapTree } from "../../shared/api";
import { clock } from "../../shared/format";
import { type PlacedNode, initialFolds, layoutTree } from "./layout";

type MindData = { placed: PlacedNode; folded: boolean; onToggle: (id: string) => void };

function MindNode({ data, selected }: NodeProps<Node<MindData>>) {
  const { placed, folded, onToggle } = data;
  const { node } = placed;
  const canFold = node.type !== "root" && node.children.length > 0;
  return (
    <div className={`mind-node ${node.type}`} data-rich={(node.type === "leaf" && !!node.detail) || undefined} data-selected={selected || undefined}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <span className="mind-label">{node.label}</span>
      {node.type === "leaf" && node.summary && <span className="mind-summary">{node.summary}</span>}
      {node.type === "leaf" && node.detail && <span className="mind-detail">{node.detail}</span>}
      {node.type === "leaf" && node.time != null && <span className="mind-time">{clock(node.time)}</span>}
      {canFold && (
        <button
          type="button"
          className="mind-fold nodrag"
          aria-label={folded ? `展开 ${node.label}` : `折叠 ${node.label}`}
          onClick={(event) => {
            event.stopPropagation();
            onToggle(placed.id);
          }}
        >
          {folded ? `+${placed.hiddenCount}` : "−"}
        </button>
      )}
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}

const NODE_TYPES = { mind: MindNode };

interface CanvasProps {
  tree: MindmapTree;
  tools?: ReactNode;
  web?: boolean;
  links: (seconds: number) => ReactNode;
}

export function MindmapCanvas(props: CanvasProps) {
  return <ReactFlowProvider><Canvas {...props} /></ReactFlowProvider>;
}

const motion = (ms: number) => matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms;

function Canvas({ tree, tools, links, web = false }: CanvasProps) {
  const [folded, setFolded] = useState(() => initialFolds(tree.root));
  const [selected, setSelected] = useState<PlacedNode | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const flow = useReactFlow();

  const close = () => {
    setSelected(null);
    trigger.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!web || !selected) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [web, selected]);

  useEffect(() => {
    const element = canvas.current;
    if (!web || !selected || !element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const viewport = flow.getViewport();
      const keepVisible = (offset: number, start: number, size: number, available: number) => {
        const center = (start + size / 2) * viewport.zoom + offset;
        const margin = Math.min(available / 2, size * viewport.zoom / 2 + 16);
        return offset + Math.max(margin, Math.min(available - margin, center)) - center;
      };
      const x = keepVisible(viewport.x, selected.x, selected.width, width);
      const y = keepVisible(viewport.y, selected.y, selected.height, height);
      if (Math.abs(x - viewport.x) > 1 || Math.abs(y - viewport.y) > 1) {
        void flow.setViewport({ ...viewport, x, y }, { duration: motion(180) });
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [flow, web, selected]);

  const toggle = (id: string) =>
    setFolded((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
        // Bring the branch that just opened into view once it is laid out.
        setFocus(id);
      } else next.add(id);
      return next;
    });

  const { nodes, edges } = useMemo(() => {
    const layout = layoutTree(tree.root, folded);
    return {
      nodes: layout.nodes.map<Node<MindData>>((placed) => ({
        id: placed.id,
        type: "mind",
        position: { x: placed.x, y: placed.y },
        width: placed.width,
        height: placed.height,
        style: { width: placed.width, height: placed.height },
        data: { placed, folded: folded.has(placed.id), onToggle: toggle },
        draggable: false,
        connectable: false,
        selected: selected?.id === placed.id,
        ariaLabel: placed.node.label,
      })),
      edges: layout.edges.map((edge) => ({ ...edge, type: "simplebezier", className: "mind-edge" })),
    };
  }, [tree, folded, selected]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const overview = web ? flow.getNodes().filter((node) => (node.data as MindData).placed.depth < 2) : undefined;
      void flow.fitView({ nodes: overview, padding: 0.14, duration: 0, maxZoom: 1 });
    });
    return () => cancelAnimationFrame(frame);
  }, [tree, flow, web]);

  useEffect(() => {
    if (!focus) return;
    const branch = nodes.filter((node) => node.id === focus || node.id.startsWith(`${focus}.`));
    requestAnimationFrame(() => void flow.fitView({ nodes: branch, padding: 0.2, duration: motion(400), maxZoom: 1, minZoom: 0.5 }));
    setFocus(null);
  }, [focus, nodes, flow]);

  return (
    <div className={web ? "mindmap web-mindmap" : "mindmap"}>
      <div className="mind-canvas" ref={canvas}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          onNodeClick={(event, node) => {
            trigger.current = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
            setSelected((node.data as MindData).placed);
            if (web && event.detail === 0) requestAnimationFrame(() => closeButton.current?.focus());
          }}
          onPaneClick={() => setSelected(null)}
          minZoom={0.2}
          maxZoom={1.6}
          nodesDraggable={false}
          nodesConnectable={false}
          proOptions={{ hideAttribution: true }}
          colorMode="dark"
          zoomOnPinch
          zoomOnDoubleClick={false}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} className="mind-dots" />
          <Controls showInteractive={false} showFitView={!web} position="bottom-left"
            aria-label="导图缩放" />
        </ReactFlow>
        <div className="mind-tools">
          <button type="button" className="btn small" onClick={() => void flow.fitView({ padding: 0.12, duration: motion(400) })}>
            适应画布
          </button>
          {tools}
        </div>
      </div>
      {selected && (
        <aside className="mind-panel" aria-label="节点摘要">
          <div className="mind-panel-head">
            <span className="badge accent">{{ root: "中心", theme: "主题", topic: "子题", leaf: "要点" }[selected.node.type]}</span>
            {web && <button className="btn quiet" ref={closeButton} type="button" onClick={close} aria-label="关闭节点摘要">×</button>}
          </div>
          <h3>{selected.node.label}</h3>
          {selected.node.summary && <p>{selected.node.summary}</p>}
          {selected.node.detail && <p className="mind-panel-detail" data-testid="mind-detail">{selected.node.detail}</p>}
          {selected.node.time != null && <div className="mind-panel-actions">{links(selected.node.time)}</div>}
        </aside>
      )}
    </div>
  );
}
