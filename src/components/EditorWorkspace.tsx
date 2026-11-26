import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  ViewportPortal,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
} from '@xyflow/react';
import {
  ArrowLeft,
  Code2,
  Columns2,
  Download,
  Eraser,
  FileText,
  HelpCircle,
  LayoutTemplate,
  Moon,
  MousePointer2,
  PanelLeft,
  Pencil,
  Plus,
  Redo2,
  Save,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Sun,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import mermaid from 'mermaid';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { DIAGRAM_TEMPLATES } from '../data/templates';
import {
  DIAGRAM_TYPE_LABELS,
  type DiagramNodeData,
  type DiagramProject,
  type DiagramType,
  type FreehandStroke,
  type NodeShape,
  type SerializedEdge,
  type SerializedNode,
} from '../types/diagram';
import { apiRequest } from '../utils/api';
import { exportCanvasAsPng, exportCanvasAsSvg, exportProjectAsPdf } from '../utils/exportDiagram';
import { diagramToMermaid, mermaidToDiagram } from '../utils/mermaidConverter';
import { DiagramNode } from './nodes/DiagramNode';
import { AiAssistantPanel } from './studio/AiAssistantPanel';
import { DocsPanel } from './studio/DocsPanel';
import { MermaidPanel } from './studio/MermaidPanel';
import { PropertiesPanel } from './studio/PropertiesPanel';

interface EditorWorkspaceProps {
  initialProject: DiagramProject;
  isGuestSandbox: boolean;
  onBack: () => void;
  onRequestAuthToSave?: (draft: DiagramProject) => void;
}

type WorkspaceLayout = 'diagram' | 'split' | 'docs';
type RightDrawerTab = 'properties' | 'mermaid' | 'ai' | null;
type CanvasTool = 'select' | 'draw' | 'eraser' | 'shape';

interface HistorySnapshot {
  nodes: SerializedNode[];
  edges: SerializedEdge[];
  drawings: FreehandStroke[];
}

interface ShapePaletteItem {
  shape: NodeShape;
  label: string;
  defaultTitle: string;
}

const SHAPE_PALETTE: ShapePaletteItem[] = [
  { shape: 'rectangle', label: 'Service Box', defaultTitle: 'API Service' },
  { shape: 'rounded', label: 'Process Step', defaultTitle: 'Process Step' },
  { shape: 'diamond', label: 'Decision Gate', defaultTitle: 'Condition?' },
  { shape: 'cylinder', label: 'Database', defaultTitle: 'Database' },
  { shape: 'cloud', label: 'Cloud / API', defaultTitle: 'External API' },
  { shape: 'circle', label: 'Event Circle', defaultTitle: 'Event' },
  { shape: 'actor', label: 'User / Client', defaultTitle: 'Client App' },
  { shape: 'server', label: 'Server / Node', defaultTitle: 'Gateway' },
  { shape: 'group', label: 'Group Zone', defaultTitle: 'VPC / Subnet' },
  { shape: 'erd', label: 'ERD Table', defaultTitle: 'entity_table' },
  { shape: 'sticky', label: 'Sticky Note', defaultTitle: 'Architecture note...' },
  { shape: 'text', label: 'Text Label', defaultTitle: 'Section Title' },
];

const PEN_COLORS = [
  { label: 'Blue', value: '#3b82f6' },
  { label: 'Emerald', value: '#10b981' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Rose', value: '#ef4444' },
  { label: 'Violet', value: '#a855f7' },
  { label: 'Ink', value: '#e4e4e7' },
];

const PEN_WIDTHS = [2, 4, 6];

function ShapePreviewSvg({ shape }: { shape: NodeShape }) {
  switch (shape) {
    case 'rectangle':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7">
          <rect x="2" y="3" width="24" height="14" rx="2.5" />
        </svg>
      );
    case 'rounded':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7">
          <rect x="2" y="3" width="24" height="14" rx="7" />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7">
          <polygon points="14,2 25,10 14,18 3,10" strokeLinejoin="round" />
        </svg>
      );
    case 'cylinder':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7">
          <ellipse cx="14" cy="5.5" rx="9" ry="2.8" />
          <path d="M5 5.5v9c0 1.55 4.03 2.8 9 2.8s9-1.25 9-2.8v-9" />
        </svg>
      );
    case 'cloud':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M8.5 16h11.5a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 10 6.5a4.5 4.5 0 0 0-1.5 9.5Z" strokeLinejoin="round" />
        </svg>
      );
    case 'circle':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7">
          <circle cx="14" cy="10" r="7.5" />
        </svg>
      );
    case 'actor':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7">
          <circle cx="14" cy="6" r="3" />
          <path d="M7.5 17c0-3.2 2.9-5 6.5-5s6.5 1.8 6.5 5" strokeLinecap="round" />
        </svg>
      );
    case 'server':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7">
          <rect x="4" y="2.5" width="20" height="6.5" rx="1.5" />
          <rect x="4" y="11" width="20" height="6.5" rx="1.5" />
          <circle cx="8" cy="5.75" r="0.8" fill="currentColor" />
          <circle cx="8" cy="14.25" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'group':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7">
          <rect x="2.5" y="2.5" width="23" height="15" rx="2.5" strokeDasharray="3 2.5" />
        </svg>
      );
    case 'erd':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7">
          <rect x="3" y="2.5" width="22" height="15" rx="2" />
          <line x1="3" y1="7.5" x2="25" y2="7.5" />
          <line x1="10" y1="7.5" x2="10" y2="17.5" />
        </svg>
      );
    case 'sticky':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M5 2.5h18v11l-4 4H5V2.5Z" strokeLinejoin="round" />
          <path d="M19 13.5h4l-4 4v-4Z" strokeLinejoin="round" />
        </svg>
      );
    case 'text':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M6 5h16M14 5v11M10.5 16h7" strokeLinecap="round" />
        </svg>
      );
  }
}

function buildSmoothSvgPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${(points[0].x + 0.5).toFixed(1)} ${(points[0].y + 0.5).toFixed(1)}`;
  }
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)}, ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

function isPointNearStroke(
  point: { x: number; y: number },
  stroke: FreehandStroke,
  threshold = 16
): boolean {
  const threshSq = threshold * threshold;
  for (const p of stroke.points) {
    const dx = p.x - point.x;
    const dy = p.y - point.y;
    if (dx * dx + dy * dy <= threshSq) return true;
  }
  return false;
}

function stripCallbacks(nodes: Node[]): SerializedNode[] {
  return nodes.map((n) => {
    const data = { ...(n.data as DiagramNodeData) };
    delete (data as Record<string, unknown>).onLabelChange;
    return {
      id: n.id,
      type: n.type || 'diagramNode',
      position: { x: n.position.x, y: n.position.y },
      data,
    };
  });
}

function serializeEdges(edges: Edge[]): SerializedEdge[] {
  return edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? null,
    targetHandle: e.targetHandle ?? null,
    label: typeof e.label === 'string' ? e.label : undefined,
    type: (e.type as SerializedEdge['type']) || 'smoothstep',
    animated: Boolean(e.animated),
  }));
}

function toFlowEdges(edges: SerializedEdge[]): Edge[] {
  return edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? undefined,
    targetHandle: e.targetHandle ?? undefined,
    label: e.label,
    type: e.type || 'smoothstep',
    animated: Boolean(e.animated),
    markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
  }));
}

function EditorInner({
  initialProject,
  isGuestSandbox,
  onBack,
  onRequestAuthToSave,
}: EditorWorkspaceProps) {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const { screenToFlowPosition, fitView } = useReactFlow();
  const canvasWrapperRef = useRef<HTMLDivElement>(null);

  const [title, setTitle] = useState(initialProject.title);
  const [diagramType, setDiagramType] = useState<DiagramType>(initialProject.diagramType);
  const [mermaidCode, setMermaidCode] = useState(initialProject.mermaidCode);
  const [documentation, setDocumentation] = useState(initialProject.documentation);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [drawings, setDrawings] = useState<FreehandStroke[]>(
    Array.isArray(initialProject.drawings) ? initialProject.drawings : []
  );

  // Layout & Panels
  const [workspaceLayout, setWorkspaceLayout] = useState<WorkspaceLayout>('split');
  const [rightDrawer, setRightDrawer] = useState<RightDrawerTab>(null);
  const [stageMode, setStageMode] = useState<'canvas' | 'mermaid'>('canvas');
  const [showLeftPalette, setShowLeftPalette] = useState(true);
  const [nativeMermaidSvg, setNativeMermaidSvg] = useState<string | null>(null);
  const [mermaidStageError, setMermaidStageError] = useState('');

  // Drawing & Shape Placement Tools
  const [canvasTool, setCanvasTool] = useState<CanvasTool>('select');
  const [pendingShape, setPendingShape] = useState<ShapePaletteItem>(SHAPE_PALETTE[0]);
  const [showShapePicker, setShowShapePicker] = useState(false);
  const [penColor, setPenColor] = useState('#3b82f6');
  const [penWidth, setPenWidth] = useState(3);
  const [activeStroke, setActiveStroke] = useState<FreehandStroke | null>(null);
  const activeStrokeRef = useRef<FreehandStroke | null>(null);
  const isErasingRef = useRef(false);
  const eraserHistoryPushedRef = useRef(false);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  // Undo / Redo & Clipboard
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);
  const clipboardRef = useRef<{ nodes: SerializedNode[]; edges: SerializedEdge[] } | null>(null);

  // Save / UI State
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const handleLabelChange = useCallback(
    (nodeId: string, newLabel: string) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, label: newLabel } } : n
        )
      );
      setDirty(true);
    },
    [setNodes]
  );

  const attachCallbacks = useCallback(
    (rawNodes: SerializedNode[]): Node[] =>
      rawNodes.map((n) => ({
        ...n,
        type: 'diagramNode',
        data: {
          ...n.data,
          onLabelChange: handleLabelChange,
        },
      })),
    [handleLabelChange]
  );

  // Initialize canvas from initialProject
  useEffect(() => {
    setNodes(attachCallbacks(initialProject.nodes));
    setEdges(toFlowEdges(initialProject.edges));
    setDrawings(Array.isArray(initialProject.drawings) ? initialProject.drawings : []);
    setTimeout(() => fitView({ padding: 0.18 }), 80);
  }, [initialProject, attachCallbacks, setNodes, setEdges, fitView]);

  const pushHistory = useCallback(() => {
    setUndoStack((prev) => [
      ...prev.slice(-29),
      {
        nodes: stripCallbacks(nodes),
        edges: serializeEdges(edges),
        drawings,
      },
    ]);
    setRedoStack([]);
    setDirty(true);
  }, [nodes, edges, drawings]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setRedoStack((r) => [
      ...r,
      { nodes: stripCallbacks(nodes), edges: serializeEdges(edges), drawings },
    ]);
    setUndoStack((u) => u.slice(0, -1));
    setNodes(attachCallbacks(previous.nodes));
    setEdges(toFlowEdges(previous.edges));
    setDrawings(previous.drawings || []);
    setDirty(true);
  }, [undoStack, nodes, edges, drawings, attachCallbacks, setNodes, setEdges]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [
      ...u,
      { nodes: stripCallbacks(nodes), edges: serializeEdges(edges), drawings },
    ]);
    setRedoStack((r) => r.slice(0, -1));
    setNodes(attachCallbacks(next.nodes));
    setEdges(toFlowEdges(next.edges));
    setDrawings(next.drawings || []);
    setDirty(true);
  }, [redoStack, nodes, edges, drawings, attachCallbacks, setNodes, setEdges]);

  const nodeTypes = useMemo(() => ({ diagramNode: DiagramNode }), []);

  const onConnect = useCallback(
    (connection: Connection) => {
      pushHistory();
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            type: 'smoothstep',
            markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
          },
          eds
        )
      );
    },
    [pushHistory, setEdges]
  );

  const addShapeAtPosition = useCallback(
    (shape: NodeShape, defaultTitle: string, pos: { x: number; y: number }) => {
      pushHistory();
      const id = `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const newNode: SerializedNode = {
        id,
        type: 'diagramNode',
        position: pos,
        zIndex: shape === 'group' ? -1 : 0,
        data: {
          label: defaultTitle,
          shape,
          accentColor:
            shape === 'cylinder'
              ? 'cyan'
              : shape === 'diamond' || shape === 'sticky'
              ? 'amber'
              : shape === 'cloud'
              ? 'violet'
              : shape === 'circle'
              ? 'emerald'
              : shape === 'text'
              ? 'slate'
              : 'blue',
          fields:
            shape === 'erd'
              ? [
                  { name: 'id', type: 'uuid', key: 'PK' },
                  { name: 'name', type: 'varchar', key: '' },
                ]
              : undefined,
        },
      };
      setNodes((nds) => [...nds, ...attachCallbacks([newNode])]);
      setSelectedNodeId(id);
      setSelectedEdgeId(null);
    },
    [pushHistory, setNodes, attachCallbacks]
  );

  const placeShapeAtCanvasCenter = useCallback(
    (item: ShapePaletteItem) => {
      const rect = canvasWrapperRef.current?.getBoundingClientRect();
      if (rect) {
        const flowPos = screenToFlowPosition({
          x: rect.left + rect.width * 0.45 + ((nodes.length % 4) - 1.5) * 28,
          y: rect.top + rect.height * 0.42 + ((nodes.length % 4) - 1.5) * 24,
        });
        addShapeAtPosition(item.shape, item.defaultTitle, {
          x: flowPos.x - 80,
          y: flowPos.y - 28,
        });
      } else {
        addShapeAtPosition(item.shape, item.defaultTitle, {
          x: 160 + (nodes.length % 4) * 60,
          y: 120 + (nodes.length % 4) * 50,
        });
      }
    },
    [screenToFlowPosition, nodes.length, addShapeAtPosition]
  );

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const shape = event.dataTransfer.getData('application/diagramly-shape') as NodeShape;
      const defaultTitle = event.dataTransfer.getData('application/diagramly-title');
      if (!shape) return;
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      addShapeAtPosition(shape, defaultTitle || 'Component', {
        x: position.x - 75,
        y: position.y - 25,
      });
    },
    [screenToFlowPosition, addShapeAtPosition]
  );

  // Freehand Drawing / Eraser / Click-to-Place-Shape Overlay Handlers
  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setShowShapePicker(false);
    setShowExportMenu(false);
    setShowTemplateMenu(false);

    const flowPt = screenToFlowPosition({ x: e.clientX, y: e.clientY });

    if (canvasTool === 'shape') {
      addShapeAtPosition(pendingShape.shape, pendingShape.defaultTitle, {
        x: flowPt.x - 80,
        y: flowPt.y - 28,
      });
      if (!e.shiftKey) {
        setCanvasTool('select');
      }
      return;
    }

    if (canvasTool === 'draw') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const strokeColor =
        theme === 'light' && penColor === '#e4e4e7' ? '#18181b' : penColor;
      const newStroke: FreehandStroke = {
        id: `stk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        points: [flowPt],
        color: strokeColor,
        width: penWidth,
      };
      activeStrokeRef.current = newStroke;
      setActiveStroke(newStroke);
      return;
    }

    if (canvasTool === 'eraser') {
      e.currentTarget.setPointerCapture(e.pointerId);
      isErasingRef.current = true;
      eraserHistoryPushedRef.current = false;
      const hit = drawings.some((s) => isPointNearStroke(flowPt, s));
      if (hit) {
        pushHistory();
        eraserHistoryPushedRef.current = true;
        setDrawings((prev) => prev.filter((s) => !isPointNearStroke(flowPt, s)));
      }
    }
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (canvasTool === 'draw' && activeStrokeRef.current) {
      const flowPt = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const pts = activeStrokeRef.current.points;
      const last = pts[pts.length - 1];
      const dx = flowPt.x - last.x;
      const dy = flowPt.y - last.y;
      if (dx * dx + dy * dy < 2) return;
      const updated: FreehandStroke = {
        ...activeStrokeRef.current,
        points: [...pts, flowPt],
      };
      activeStrokeRef.current = updated;
      setActiveStroke(updated);
      return;
    }

    if (canvasTool === 'eraser' && isErasingRef.current) {
      const flowPt = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const hit = drawings.some((s) => isPointNearStroke(flowPt, s));
      if (hit) {
        if (!eraserHistoryPushedRef.current) {
          pushHistory();
          eraserHistoryPushedRef.current = true;
        }
        setDrawings((prev) => prev.filter((s) => !isPointNearStroke(flowPt, s)));
      }
    }
  };

  const finishOverlayPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (canvasTool === 'draw' && activeStrokeRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if not captured
      }
      const committed = activeStrokeRef.current;
      activeStrokeRef.current = null;
      setActiveStroke(null);
      if (committed.points.length >= 1) {
        pushHistory();
        setDrawings((prev) => [...prev, committed]);
      }
    }
    if (canvasTool === 'eraser') {
      isErasingRef.current = false;
      eraserHistoryPushedRef.current = false;
    }
  };

  const handleClearInk = () => {
    if (drawings.length === 0) return;
    pushHistory();
    setDrawings([]);
    notify('Cleared freehand ink');
  };

  const handleSave = useCallback(async () => {
    setSaving(true);
    const cleanNodes = stripCallbacks(nodes);
    const cleanEdges = serializeEdges(edges);

    try {
      if (isGuestSandbox || !user) {
        const draft: DiagramProject = {
          ...initialProject,
          title,
          diagramType,
          nodes: cleanNodes,
          edges: cleanEdges,
          drawings,
          mermaidCode,
          documentation,
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem('diagramly_guest_sandbox', JSON.stringify(draft));
        setDirty(false);
        notify('Saved to local browser sandbox');
      } else {
        await apiRequest(`/api/projects/${initialProject.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title,
            diagramType,
            nodes: cleanNodes,
            edges: cleanEdges,
            drawings,
            mermaidCode,
            documentation,
          }),
        });
        setDirty(false);
        notify('Project saved');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }, [
    nodes,
    edges,
    drawings,
    isGuestSandbox,
    user,
    initialProject,
    title,
    diagramType,
    mermaidCode,
    documentation,
    notify,
  ]);

  // Keyboard shortcuts: Undo, Redo, Copy, Paste, Delete, Save, Canvas Tools
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
        return;
      }

      if (isEditingText) return;

      if (e.key === 'Escape') {
        setCanvasTool('select');
        setShowShapePicker(false);
        setShowExportMenu(false);
        setShowTemplateMenu(false);
        return;
      }

      if (!mod) {
        const lower = e.key.toLowerCase();
        if (lower === 'v') {
          setCanvasTool('select');
          setShowShapePicker(false);
          return;
        }
        if (lower === 'd') {
          setCanvasTool('draw');
          setShowShapePicker(false);
          setStageMode('canvas');
          if (workspaceLayout === 'docs') setWorkspaceLayout('split');
          return;
        }
        if (lower === 'e') {
          setCanvasTool('eraser');
          setShowShapePicker(false);
          setStageMode('canvas');
          if (workspaceLayout === 'docs') setWorkspaceLayout('split');
          return;
        }
        if (lower === 's') {
          setShowShapePicker((v) => !v);
          setStageMode('canvas');
          if (workspaceLayout === 'docs') setWorkspaceLayout('split');
          return;
        }
        if (lower === 'n') {
          const stickyItem = SHAPE_PALETTE.find((s) => s.shape === 'sticky')!;
          setPendingShape(stickyItem);
          setCanvasTool('shape');
          setShowShapePicker(false);
          setStageMode('canvas');
          if (workspaceLayout === 'docs') setWorkspaceLayout('split');
          return;
        }
        if (lower === 't') {
          const textItem = SHAPE_PALETTE.find((s) => s.shape === 'text')!;
          setPendingShape(textItem);
          setCanvasTool('shape');
          setShowShapePicker(false);
          setStageMode('canvas');
          if (workspaceLayout === 'docs') setWorkspaceLayout('split');
          return;
        }
      }

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === 'c') {
        const selectedNodes = nodes.filter((n) => n.selected);
        if (selectedNodes.length === 0) return;
        const selectedIds = new Set(selectedNodes.map((n) => n.id));
        const selectedEdges = edges.filter(
          (edge) => selectedIds.has(edge.source) && selectedIds.has(edge.target)
        );
        clipboardRef.current = {
          nodes: stripCallbacks(selectedNodes),
          edges: serializeEdges(selectedEdges),
        };
        notify(`Copied ${selectedNodes.length} node(s)`);
      } else if (mod && e.key.toLowerCase() === 'v') {
        if (!clipboardRef.current || clipboardRef.current.nodes.length === 0) return;
        e.preventDefault();
        pushHistory();
        const idMap = new Map<string, string>();
        const pastedNodes: SerializedNode[] = clipboardRef.current.nodes.map((n, i) => {
          const newId = `n_${Date.now().toString(36)}_${i}`;
          idMap.set(n.id, newId);
          return {
            ...n,
            id: newId,
            position: { x: n.position.x + 40, y: n.position.y + 40 },
          };
        });
        const pastedEdges: SerializedEdge[] = clipboardRef.current.edges.map((ed, i) => ({
          ...ed,
          id: `e_${Date.now().toString(36)}_${i}`,
          source: idMap.get(ed.source) || ed.source,
          target: idMap.get(ed.target) || ed.target,
        }));
        setNodes((nds) => [
          ...nds.map((n) => ({ ...n, selected: false })),
          ...attachCallbacks(pastedNodes).map((n) => ({ ...n, selected: true })),
        ]);
        setEdges((eds) => [...eds, ...toFlowEdges(pastedEdges)]);
        notify(`Pasted ${pastedNodes.length} node(s)`);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        const hasSelected = nodes.some((n) => n.selected) || edges.some((ed) => ed.selected);
        if (!hasSelected) return;
        e.preventDefault();
        pushHistory();
        const removedIds = new Set(nodes.filter((n) => n.selected).map((n) => n.id));
        setNodes((nds) => nds.filter((n) => !n.selected));
        setEdges((eds) =>
          eds.filter(
            (ed) => !ed.selected && !removedIds.has(ed.source) && !removedIds.has(ed.target)
          )
        );
        setSelectedNodeId(null);
        setSelectedEdgeId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    nodes,
    edges,
    workspaceLayout,
    handleUndo,
    handleRedo,
    handleSave,
    pushHistory,
    setNodes,
    setEdges,
    attachCallbacks,
    notify,
  ]);

  // Render Mermaid SVG when stageMode === 'mermaid'
  useEffect(() => {
    if (stageMode !== 'mermaid') return;
    let cancelled = false;
    async function renderStage() {
      try {
        mermaid.initialize({
          startOnLoad: false,
          theme: theme === 'dark' ? 'dark' : 'default',
          securityLevel: 'strict',
          suppressErrorRendering: true,
        });
        const { svg } = await mermaid.render(`stage_mmd_${Date.now()}`, mermaidCode);
        if (!cancelled) {
          setNativeMermaidSvg(svg);
          setMermaidStageError('');
        }
      } catch (err) {
        if (!cancelled) {
          setMermaidStageError(err instanceof Error ? err.message : 'Invalid Mermaid syntax');
        }
      }
    }
    renderStage();
    return () => {
      cancelled = true;
    };
  }, [stageMode, mermaidCode, theme]);

  const selectedNode = useMemo(() => {
    const found = nodes.find((n) => n.id === selectedNodeId);
    return found ? stripCallbacks([found])[0] : null;
  }, [nodes, selectedNodeId]);

  const selectedEdge = useMemo(() => {
    const found = edges.find((e) => e.id === selectedEdgeId);
    return found ? serializeEdges([found])[0] : null;
  }, [edges, selectedEdgeId]);

  const handleUpdateNode = (nodeId: string, patch: Partial<DiagramNodeData>) => {
    setNodes((nds) =>
      nds.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n))
    );
    setDirty(true);
  };

  const handleUpdateEdge = (edgeId: string, patch: Partial<SerializedEdge>) => {
    setEdges((eds) =>
      eds.map((e) => (e.id === edgeId ? { ...e, ...patch } : e))
    );
    setDirty(true);
  };

  const handleDeleteNode = (nodeId: string) => {
    pushHistory();
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    setSelectedNodeId(null);
  };

  const handleDeleteEdge = (edgeId: string) => {
    pushHistory();
    setEdges((eds) => eds.filter((e) => e.id !== edgeId));
    setSelectedEdgeId(null);
  };

  const handleSyncMermaidFromCanvas = () => {
    const code = diagramToMermaid(stripCallbacks(nodes), serializeEdges(edges), diagramType);
    setMermaidCode(code);
    setDirty(true);
    notify('Mermaid code updated from canvas');
  };

  const handleApplyMermaidToCanvas = () => {
    const parsed = mermaidToDiagram(mermaidCode);
    if (parsed.nodes.length === 0) {
      notify('Could not parse any nodes from Mermaid code');
      return;
    }
    pushHistory();
    setNodes(attachCallbacks(parsed.nodes));
    setEdges(toFlowEdges(parsed.edges));
    if (parsed.detectedType === 'erd' || parsed.detectedType === 'sequence') {
      setDiagramType(parsed.detectedType);
    }
    setStageMode('canvas');
    if (workspaceLayout === 'docs') setWorkspaceLayout('split');
    setTimeout(() => fitView({ padding: 0.18 }), 80);
    notify(`Imported ${parsed.nodes.length} nodes to canvas`);
  };

  const handleLoadTemplate = (templateId: string) => {
    const tpl = DIAGRAM_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    pushHistory();
    setDiagramType(tpl.diagramType);
    setNodes(attachCallbacks(tpl.nodes));
    setEdges(toFlowEdges(tpl.edges));
    setDrawings([]);
    setMermaidCode(tpl.mermaidCode);
    setDocumentation(tpl.documentation);
    setShowTemplateMenu(false);
    setStageMode('canvas');
    setTimeout(() => fitView({ padding: 0.18 }), 80);
    notify(`Loaded template: ${tpl.title}`);
  };

  const handleExport = async (format: 'png' | 'svg' | 'pdf') => {
    setShowExportMenu(false);
    if (!canvasWrapperRef.current) return;
    try {
      const isDark = theme === 'dark';
      if (format === 'png') {
        await exportCanvasAsPng(canvasWrapperRef.current, title, isDark);
        notify('Exported PNG image');
      } else if (format === 'svg') {
        await exportCanvasAsSvg(
          canvasWrapperRef.current,
          title,
          isDark,
          stageMode === 'mermaid' ? nativeMermaidSvg : null
        );
        notify('Exported SVG vector');
      } else {
        await exportProjectAsPdf(canvasWrapperRef.current, title, documentation, isDark);
        notify('Exported PDF specification');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const toggleDrawer = (tab: Exclude<RightDrawerTab, null>) => {
    setRightDrawer((prev) => (prev === tab ? null : tab));
  };

  const renderedStrokes = useMemo(
    () => (activeStroke ? [...drawings, activeStroke] : drawings),
    [drawings, activeStroke]
  );

  return (
    <div className="h-screen w-screen flex flex-col bg-zinc-50 dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100 overflow-hidden">
      {/* Studio Top Bar */}
      <header className="h-14 shrink-0 border-b border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#0D0D10] px-3 sm:px-4 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isGuestSandbox ? 'Home' : 'Dashboard'}</span>
          </button>

          {workspaceLayout !== 'docs' && (
            <button
              type="button"
              onClick={() => setShowLeftPalette((v) => !v)}
              title="Toggle Shape Palette"
              className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
                showLeftPalette
                  ? 'border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                  : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900'
              }`}
            >
              <PanelLeft className="w-3.5 h-3.5" />
            </button>
          )}

          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
            className="font-display text-sm font-semibold bg-transparent border border-transparent hover:border-zinc-300 dark:hover:border-zinc-700 focus:border-blue-500 rounded px-2 py-1 focus:outline-none min-w-[130px] max-w-[220px] truncate"
          />

          <select
            value={diagramType}
            onChange={(e) => {
              setDiagramType(e.target.value as DiagramType);
              setDirty(true);
            }}
            className="hidden xl:block px-2 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 focus:outline-none shrink-0"
          >
            {(Object.keys(DIAGRAM_TYPE_LABELS) as DiagramType[]).map((key) => (
              <option key={key} value={key}>
                {DIAGRAM_TYPE_LABELS[key]}
              </option>
            ))}
          </select>
        </div>

        {/* Center Workspace Layout Switcher & History */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              title="Undo (Ctrl+Z)"
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              title="Redo (Ctrl+Y)"
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-40"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-0.5 p-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg">
            <button
              type="button"
              onClick={() => setWorkspaceLayout('diagram')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                workspaceLayout === 'diagram'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Diagram
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceLayout('split')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                workspaceLayout === 'split'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Columns2 className="w-3 h-3" />
              <span>Diagram + Docs</span>
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceLayout('docs')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                workspaceLayout === 'docs'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <FileText className="w-3 h-3" />
              <span>Docs</span>
            </button>
          </div>

          {workspaceLayout !== 'docs' && (
            <div className="hidden md:flex items-center gap-0.5 p-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg">
              <button
                type="button"
                onClick={() => setStageMode('canvas')}
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  stageMode === 'canvas'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                Canvas
              </button>
              <button
                type="button"
                onClick={() => setStageMode('mermaid')}
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  stageMode === 'mermaid'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                Mermaid SVG
              </button>
            </div>
          )}
        </div>

        {/* Right Actions: Utility Drawers, Save, Export, Theme, Shortcuts */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-0.5 p-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg">
            <button
              type="button"
              onClick={() => toggleDrawer('properties')}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                rightDrawer === 'properties'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Props</span>
            </button>
            <button
              type="button"
              onClick={() => toggleDrawer('mermaid')}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                rightDrawer === 'mermaid'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Code</span>
            </button>
            <button
              type="button"
              onClick={() => toggleDrawer('ai')}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                rightDrawer === 'ai'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-500" />
              <span>AI</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : dirty ? 'Save*' : 'Saved'}</span>
          </button>

          {isGuestSandbox && onRequestAuthToSave && (
            <button
              type="button"
              onClick={() =>
                onRequestAuthToSave({
                  ...initialProject,
                  title,
                  diagramType,
                  nodes: stripCallbacks(nodes),
                  edges: serializeEdges(edges),
                  drawings,
                  mermaidCode,
                  documentation,
                })
              }
              className="hidden 2xl:inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900 whitespace-nowrap"
            >
              Sign in to Sync
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowTemplateMenu(false);
                setShowExportMenu((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
            {showExportMenu && (
              <div className="absolute right-0 mt-1.5 w-44 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] shadow-lg py-1 z-50 text-xs">
                <button
                  type="button"
                  onClick={() => handleExport('png')}
                  className="w-full text-left px-3.5 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  Export as PNG Image
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('svg')}
                  className="w-full text-left px-3.5 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  Export as SVG Vector
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('pdf')}
                  className="w-full text-left px-3.5 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  Export as PDF + Docs
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            title="Toggle theme"
            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setShowShortcuts(true)}
            title="Keyboard shortcuts"
            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Studio Body */}
      <div className="flex-1 min-h-0 flex">
        {/* Left Shape & Template Palette */}
        {workspaceLayout !== 'docs' && showLeftPalette && (
          <aside className="w-52 shrink-0 border-r border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#0D0D10] p-3 flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="flex items-center justify-between px-1 mb-2">
                <span className="text-[11px] font-medium text-zinc-500">
                  Select or Drag Shape
                </span>
              </div>
              <div className="space-y-1">
                {SHAPE_PALETTE.map((item) => {
                  const isActivePlacement =
                    canvasTool === 'shape' && pendingShape.shape === item.shape;
                  return (
                    <div
                      key={item.shape}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/diagramly-shape', item.shape);
                        e.dataTransfer.setData('application/diagramly-title', item.defaultTitle);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      className={`group flex items-center justify-between gap-1.5 px-2 py-1.5 text-xs font-medium rounded-lg border transition-colors select-none ${
                        isActivePlacement
                          ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                          : 'border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-900/50 hover:border-blue-500/50 hover:bg-blue-500/5'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setPendingShape(item);
                          setCanvasTool('shape');
                          setStageMode('canvas');
                          setShowShapePicker(false);
                        }}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                        title={`Click to draw ${item.label} on canvas`}
                      >
                        <span className="text-blue-600 dark:text-blue-400 shrink-0">
                          <ShapePreviewSvg shape={item.shape} />
                        </span>
                        <span className="truncate">{item.label}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setStageMode('canvas');
                          placeShapeAtCanvasCenter(item);
                        }}
                        title={`Add ${item.label} to center`}
                        className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-blue-500/15 text-zinc-500 hover:text-blue-500 transition-opacity shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-zinc-200 dark:border-zinc-800 relative">
              <button
                type="button"
                onClick={() => {
                  setShowExportMenu(false);
                  setShowTemplateMenu((v) => !v);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <LayoutTemplate className="w-3.5 h-3.5" />
                <span>Load Template</span>
              </button>
              {showTemplateMenu && (
                <div className="absolute bottom-12 left-0 w-64 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] shadow-xl p-1.5 z-50 space-y-0.5">
                  {DIAGRAM_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleLoadTemplate(tpl.id)}
                      className="w-full text-left px-2.5 py-2 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-900"
                    >
                      <div className="text-xs font-medium truncate">{tpl.title}</div>
                      <div className="text-[10px] text-zinc-500">
                        {DIAGRAM_TYPE_LABELS[tpl.diagramType]}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Center Diagram Canvas Stage */}
        {workspaceLayout !== 'docs' && (
          <div ref={canvasWrapperRef} className="flex-1 relative min-w-0 h-full">
            {stageMode === 'canvas' ? (
              <>
                <ReactFlow
                  nodes={nodes}
                  edges={edges}
                  nodeTypes={nodeTypes}
                  onNodesChange={(changes) => {
                    onNodesChange(changes);
                    if (
                      changes.getByType('position').length > 0 ||
                      changes.getByType('remove').length > 0
                    ) {
                      setDirty(true);
                    }
                  }}
                  onEdgesChange={(changes) => {
                    onEdgesChange(changes);
                    if (changes.getByType('remove').length > 0) {
                      setDirty(true);
                    }
                  }}
                  onConnect={onConnect}
                  onDragOver={onDragOver}
                  onDrop={onDrop}
                  onNodeDragStart={() => pushHistory()}
                  onNodeClick={(_e, node) => {
                    setSelectedNodeId(node.id);
                    setSelectedEdgeId(null);
                  }}
                  onEdgeClick={(_e, edge) => {
                    setSelectedEdgeId(edge.id);
                    setSelectedNodeId(null);
                  }}
                  onPaneClick={() => {
                    setSelectedNodeId(null);
                    setSelectedEdgeId(null);
                    setShowExportMenu(false);
                    setShowTemplateMenu(false);
                    setShowShapePicker(false);
                  }}
                  forceColorMode={theme}
                  fitView
                  deleteKeyCode={null}
                  defaultEdgeOptions={{
                    type: 'smoothstep',
                    markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
                  }}
                >
                  <Background
                    variant={BackgroundVariant.Dots}
                    gap={20}
                    size={1.2}
                    color={theme === 'dark' ? '#27272a' : '#d4d4d8'}
                  />
                  <ViewportPortal>
                    <svg className="absolute top-0 left-0 w-px h-px overflow-visible pointer-events-none">
                      {renderedStrokes.map((stroke) => (
                        <path
                          key={stroke.id}
                          d={buildSmoothSvgPath(stroke.points)}
                          stroke={stroke.color}
                          strokeWidth={stroke.width}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          fill="none"
                        />
                      ))}
                    </svg>
                  </ViewportPortal>
                  <Controls />
                  <MiniMap
                    nodeStrokeWidth={3}
                    zoomable
                    pannable
                    maskColor={theme === 'dark' ? 'rgba(9,9,11,0.7)' : 'rgba(250,250,250,0.7)'}
                  />
                </ReactFlow>

                {/* Interactive Drawing / Eraser / Click-to-Place-Shape Overlay */}
                {canvasTool !== 'select' && (
                  <div
                    onPointerDown={handleOverlayPointerDown}
                    onPointerMove={handleOverlayPointerMove}
                    onPointerUp={finishOverlayPointer}
                    onPointerCancel={finishOverlayPointer}
                    className={`absolute inset-0 z-20 touch-none ${
                      canvasTool === 'eraser' ? 'cursor-cell' : 'cursor-crosshair'
                    }`}
                  />
                )}

                {/* Active Tool Hint Banner */}
                {canvasTool !== 'select' && (
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-blue-500/40 bg-white/95 dark:bg-[#111114]/95 backdrop-blur shadow-md text-xs">
                    {canvasTool === 'shape' && (
                      <>
                        <span className="text-blue-600 dark:text-blue-400">
                          <ShapePreviewSvg shape={pendingShape.shape} />
                        </span>
                        <span className="font-medium">
                          Click canvas to place {pendingShape.label}
                        </span>
                        <span className="text-zinc-500 hidden sm:inline">
                          · Shift+Click for multiple
                        </span>
                      </>
                    )}
                    {canvasTool === 'draw' && (
                      <span className="font-medium">
                        Freehand Draw active · Drag on canvas to sketch
                      </span>
                    )}
                    {canvasTool === 'eraser' && (
                      <span className="font-medium">
                        Ink Eraser active · Drag over drawn strokes to remove
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setCanvasTool('select')}
                      className="px-2 py-0.5 text-[11px] font-medium rounded border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      Done (Esc)
                    </button>
                  </div>
                )}

                {/* Floating Canvas Drawing & Shape Selection Toolbelt */}
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2">
                  {/* Pen Options Strip when Draw is Active */}
                  {canvasTool === 'draw' && (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-[#111114]/95 backdrop-blur shadow-lg">
                      <div className="flex items-center gap-1.5 pr-2 border-r border-zinc-200 dark:border-zinc-800">
                        {PEN_COLORS.map((c) => {
                          const displayColor =
                            theme === 'light' && c.value === '#e4e4e7' ? '#18181b' : c.value;
                          return (
                            <button
                              key={c.label}
                              type="button"
                              title={c.label}
                              onClick={() => setPenColor(c.value)}
                              className={`w-4 h-4 rounded-full border transition-transform ${
                                penColor === c.value
                                  ? 'scale-115 ring-2 ring-blue-500 ring-offset-1 ring-offset-white dark:ring-offset-[#111114]'
                                  : 'border-zinc-400/50'
                              }`}
                              style={{ backgroundColor: displayColor }}
                            />
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-1">
                        {PEN_WIDTHS.map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => setPenWidth(w)}
                            title={`${w}px stroke`}
                            className={`px-2 py-0.5 text-[11px] font-mono rounded ${
                              penWidth === w
                                ? 'bg-blue-600 text-white'
                                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            {w}px
                          </button>
                        ))}
                      </div>
                      {drawings.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearInk}
                          title="Clear all freehand drawings"
                          className="ml-1 pl-2 border-l border-zinc-200 dark:border-zinc-800 inline-flex items-center gap-1 text-[11px] text-rose-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Clear</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Visual Shape Grid Picker Popover */}
                  {showShapePicker && (
                    <div className="w-[340px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/98 dark:bg-[#111114]/98 backdrop-blur shadow-xl p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold">Choose Shape to Draw</span>
                        <button
                          type="button"
                          onClick={() => setShowShapePicker(false)}
                          className="p-0.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {SHAPE_PALETTE.map((item) => {
                          const isSelected =
                            canvasTool === 'shape' && pendingShape.shape === item.shape;
                          return (
                            <button
                              key={item.shape}
                              type="button"
                              onClick={() => {
                                setPendingShape(item);
                                setCanvasTool('shape');
                                setShowShapePicker(false);
                              }}
                              className={`flex flex-col items-center justify-center gap-1.5 p-2 rounded-lg border text-[11px] font-medium transition-colors ${
                                isSelected
                                  ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                                  : 'border-zinc-200 dark:border-zinc-800 hover:border-blue-500/50 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                              }`}
                            >
                              <span className="text-blue-600 dark:text-blue-400">
                                <ShapePreviewSvg shape={item.shape} />
                              </span>
                              <span className="truncate w-full text-center">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Main Toolbelt Strip */}
                  <div className="flex items-center gap-1 px-1.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-[#111114]/95 backdrop-blur shadow-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setCanvasTool('select');
                        setShowShapePicker(false);
                      }}
                      title="Select & Move (V)"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        canvasTool === 'select'
                          ? 'bg-blue-600 text-white'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <MousePointer2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Select</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCanvasTool('draw');
                        setShowShapePicker(false);
                      }}
                      title="Freehand Pen Draw (D)"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        canvasTool === 'draw'
                          ? 'bg-blue-600 text-white'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Draw</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowShapePicker((v) => !v)}
                      title="Pick Shape to Draw (S)"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        canvasTool === 'shape' || showShapePicker
                          ? 'bg-blue-600 text-white'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <Shapes className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Shapes</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPendingShape(SHAPE_PALETTE.find((s) => s.shape === 'sticky')!);
                        setCanvasTool('shape');
                        setShowShapePicker(false);
                      }}
                      title="Place Sticky Note (N)"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        canvasTool === 'shape' && pendingShape.shape === 'sticky'
                          ? 'bg-blue-600 text-white'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <StickyNote className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Note</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPendingShape(SHAPE_PALETTE.find((s) => s.shape === 'text')!);
                        setCanvasTool('shape');
                        setShowShapePicker(false);
                      }}
                      title="Place Text Label (T)"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        canvasTool === 'shape' && pendingShape.shape === 'text'
                          ? 'bg-blue-600 text-white'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <Type className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Text</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCanvasTool('eraser');
                        setShowShapePicker(false);
                      }}
                      title="Erase Freehand Ink (E)"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        canvasTool === 'eraser'
                          ? 'bg-blue-600 text-white'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Eraser</span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center p-8 overflow-auto bg-zinc-50 dark:bg-[#09090B] relative">
                <button
                  type="button"
                  onClick={handleSyncMermaidFromCanvas}
                  className="absolute top-4 right-4 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] hover:bg-zinc-100 dark:hover:bg-zinc-900 shadow-sm"
                >
                  Sync from Visual Canvas
                </button>
                {mermaidStageError ? (
                  <div className="max-w-md rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-xs font-mono text-amber-500">
                    {mermaidStageError}
                  </div>
                ) : nativeMermaidSvg ? (
                  <div
                    className="max-w-full max-h-full overflow-auto rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-8 [&_svg]:max-w-full"
                    dangerouslySetInnerHTML={{ __html: nativeMermaidSvg }}
                  />
                ) : (
                  <div className="text-xs text-zinc-500">Rendering Mermaid diagram...</div>
                )}
              </div>
            )}

            {toast && (
              <div className="absolute top-14 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium shadow-lg">
                {toast}
              </div>
            )}
          </div>
        )}

        {/* Live Side-by-Side or Full Technical Documentation Workspace */}
        {(workspaceLayout === 'split' || workspaceLayout === 'docs') && (
          <section
            className={`${
              workspaceLayout === 'docs'
                ? 'flex-1 max-w-4xl mx-auto w-full border-x'
                : rightDrawer
                ? 'w-[340px] xl:w-[390px] shrink-0 border-l'
                : 'w-[380px] lg:w-[440px] xl:w-[480px] shrink-0 border-l'
            } border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#0D0D10] flex flex-col min-h-0`}
          >
            <DocsPanel
              documentation={documentation}
              onChange={(doc) => {
                setDocumentation(doc);
                setDirty(true);
              }}
            />
          </section>
        )}

        {/* Collapsible Right Utility Drawer: Properties / Mermaid Code / AI Assistant */}
        {rightDrawer && (
          <aside className="w-[350px] xl:w-[380px] shrink-0 border-l border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#0D0D10] flex flex-col min-h-0">
            <div className="flex items-center justify-between px-3 py-2 border-b border-zinc-200 dark:border-zinc-800/80 bg-zinc-50 dark:bg-[#09090B]">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                {rightDrawer === 'properties' && (
                  <>
                    <SlidersHorizontal className="w-3.5 h-3.5 text-blue-500" />
                    <span>Properties</span>
                  </>
                )}
                {rightDrawer === 'mermaid' && (
                  <>
                    <Code2 className="w-3.5 h-3.5 text-blue-500" />
                    <span>Mermaid Diagram-as-Code</span>
                  </>
                )}
                {rightDrawer === 'ai' && (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                    <span>Diagramly AI Studio</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setRightDrawer(null)}
                title="Close panel"
                className="p-1 rounded text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
              {rightDrawer === 'properties' && (
                <PropertiesPanel
                  selectedNode={selectedNode}
                  selectedEdge={selectedEdge}
                  nodeCount={nodes.length}
                  edgeCount={edges.length}
                  onUpdateNode={handleUpdateNode}
                  onUpdateEdge={handleUpdateEdge}
                  onDeleteNode={handleDeleteNode}
                  onDeleteEdge={handleDeleteEdge}
                />
              )}
              {rightDrawer === 'mermaid' && (
                <MermaidPanel
                  mermaidCode={mermaidCode}
                  onChangeCode={(code) => {
                    setMermaidCode(code);
                    setDirty(true);
                  }}
                  onSyncFromCanvas={handleSyncMermaidFromCanvas}
                  onApplyToCanvas={handleApplyMermaidToCanvas}
                  onSvgGenerated={setNativeMermaidSvg}
                />
              )}
              {rightDrawer === 'ai' && (
                <AiAssistantPanel
                  diagramType={diagramType}
                  nodes={stripCallbacks(nodes)}
                  edges={serializeEdges(edges)}
                  documentation={documentation}
                  onApplyGeneratedDiagram={(result) => {
                    pushHistory();
                    if (result.title) setTitle(result.title);
                    if (result.diagramType) setDiagramType(result.diagramType);
                    setNodes(attachCallbacks(result.nodes));
                    setEdges(toFlowEdges(result.edges));
                    if (result.mermaidCode) {
                      setMermaidCode(result.mermaidCode);
                    } else {
                      setMermaidCode(
                        diagramToMermaid(
                          result.nodes,
                          result.edges,
                          result.diagramType || diagramType
                        )
                      );
                    }
                    if (result.documentation) setDocumentation(result.documentation);
                    setStageMode('canvas');
                    if (workspaceLayout === 'docs') setWorkspaceLayout('split');
                    setTimeout(() => fitView({ padding: 0.18 }), 80);
                    notify('Canvas updated by Diagramly AI');
                  }}
                  onApplyDocumentation={(doc) => {
                    setDocumentation(doc);
                    setDirty(true);
                    if (workspaceLayout === 'diagram') setWorkspaceLayout('split');
                    notify('Technical documentation generated');
                  }}
                />
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Keyboard Shortcuts Modal */}
      {showShortcuts && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-bold">Keyboard Shortcuts</h2>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                className="p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Select / Pan tool</span>
                <span className="font-mono">V or Esc</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Freehand Pen Draw</span>
                <span className="font-mono">D</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Shape Picker</span>
                <span className="font-mono">S</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Sticky Note / Text</span>
                <span className="font-mono">N / T</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Ink Eraser</span>
                <span className="font-mono">E</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Save project</span>
                <span className="font-mono">Ctrl / Cmd + S</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Undo / Redo</span>
                <span className="font-mono">Ctrl / Cmd + Z / Y</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Copy / Paste nodes</span>
                <span className="font-mono">Ctrl / Cmd + C / V</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Delete selected</span>
                <span className="font-mono">Delete / Backspace</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Inline edit node</span>
                <span className="font-mono">Double Click Node</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function EditorWorkspace(props: EditorWorkspaceProps) {
  return (
    <ReactFlowProvider>
      <EditorInner {...props} />
    </ReactFlowProvider>
  );
}
