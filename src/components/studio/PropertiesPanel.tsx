import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  AccentColor,
  DiagramNodeData,
  ErdField,
  NodeShape,
  SerializedEdge,
  SerializedNode,
} from '../../types/diagram';

interface PropertiesPanelProps {
  selectedNode: SerializedNode | null;
  selectedEdge: SerializedEdge | null;
  nodeCount: number;
  edgeCount: number;
  onUpdateNode: (nodeId: string, patch: Partial<DiagramNodeData>) => void;
  onUpdateEdge: (edgeId: string, patch: Partial<SerializedEdge>) => void;
  onDeleteNode: (nodeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
}

const SHAPES: Array<{ value: NodeShape; label: string }> = [
  { value: 'rectangle', label: 'Service / Box' },
  { value: 'rounded', label: 'Process / Rounded' },
  { value: 'diamond', label: 'Decision' },
  { value: 'cylinder', label: 'Database' },
  { value: 'cloud', label: 'Cloud / External' },
  { value: 'circle', label: 'Event / Circle' },
  { value: 'actor', label: 'Actor / Client' },
  { value: 'server', label: 'Server / Gateway' },
  { value: 'group', label: 'Group Container' },
  { value: 'erd', label: 'ERD Table' },
  { value: 'sticky', label: 'Sticky Note' },
  { value: 'text', label: 'Text Label' },
];

const COLORS: Array<{ value: AccentColor; label: string; swatch: string }> = [
  { value: 'blue', label: 'Cobalt', swatch: 'bg-blue-500' },
  { value: 'violet', label: 'Violet', swatch: 'bg-violet-500' },
  { value: 'emerald', label: 'Emerald', swatch: 'bg-emerald-500' },
  { value: 'amber', label: 'Amber', swatch: 'bg-amber-500' },
  { value: 'cyan', label: 'Cyan', swatch: 'bg-cyan-500' },
  { value: 'rose', label: 'Rose', swatch: 'bg-rose-500' },
  { value: 'slate', label: 'Slate', swatch: 'bg-zinc-500' },
];

export function PropertiesPanel({
  selectedNode,
  selectedEdge,
  nodeCount,
  edgeCount,
  onUpdateNode,
  onUpdateEdge,
  onDeleteNode,
  onDeleteEdge,
}: PropertiesPanelProps) {
  if (!selectedNode && !selectedEdge) {
    return (
      <div className="p-5 space-y-5 text-xs">
        <div>
          <h3 className="font-display text-sm font-semibold text-zinc-950 dark:text-white">
            Properties Inspector
          </h3>
          <p className="text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
            Click any node or connection line on the canvas to edit its label, shape, color, or
            schema fields. Double-click a node to rename inline.
          </p>
        </div>

        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
          <div className="flex justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">Nodes on canvas</span>
            <span className="font-mono tabular-nums font-medium">{nodeCount}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">Connections</span>
            <span className="font-mono tabular-nums font-medium">{edgeCount}</span>
          </div>
        </div>

        <div className="space-y-2 text-[11px] text-zinc-500 dark:text-zinc-400">
          <div className="font-medium text-zinc-700 dark:text-zinc-300">Quick Shortcuts</div>
          <div className="flex justify-between">
            <span>Undo / Redo</span>
            <span className="font-mono">Ctrl+Z / Ctrl+Y</span>
          </div>
          <div className="flex justify-between">
            <span>Copy / Paste</span>
            <span className="font-mono">Ctrl+C / Ctrl+V</span>
          </div>
          <div className="flex justify-between">
            <span>Delete Selected</span>
            <span className="font-mono">Del / Backspace</span>
          </div>
          <div className="flex justify-between">
            <span>Save Project</span>
            <span className="font-mono">Ctrl+S</span>
          </div>
        </div>
      </div>
    );
  }

  if (selectedEdge) {
    return (
      <div className="p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold">Connection Properties</h3>
          <button
            type="button"
            onClick={() => onDeleteEdge(selectedEdge.id)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-rose-500 hover:bg-rose-500/10"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>

        <div>
          <label className="block font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
            Label
          </label>
          <input
            type="text"
            value={selectedEdge.label || ''}
            onChange={(e) => onUpdateEdge(selectedEdge.id, { label: e.target.value })}
            placeholder="e.g. HTTPS / gRPC"
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
            Routing Style
          </label>
          <select
            value={selectedEdge.type || 'smoothstep'}
            onChange={(e) =>
              onUpdateEdge(selectedEdge.id, {
                type: e.target.value as SerializedEdge['type'],
              })
            }
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="smoothstep">Smooth Step</option>
            <option value="default">Bezier Curve</option>
            <option value="step">Orthogonal Step</option>
            <option value="straight">Straight Line</option>
          </select>
        </div>

        <label className="flex items-center justify-between pt-2 cursor-pointer">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            Animated Data Flow
          </span>
          <input
            type="checkbox"
            checked={Boolean(selectedEdge.animated)}
            onChange={(e) => onUpdateEdge(selectedEdge.id, { animated: e.target.checked })}
            className="w-4 h-4 accent-blue-600"
          />
        </label>
      </div>
    );
  }

  const node = selectedNode!;
  const fields: ErdField[] = node.data.fields || [];

  const updateField = (idx: number, patch: Partial<ErdField>) => {
    const next = fields.map((f, i) => (i === idx ? { ...f, ...patch } : f));
    onUpdateNode(node.id, { fields: next });
  };

  const addField = () => {
    onUpdateNode(node.id, {
      fields: [...fields, { name: 'new_column', type: 'varchar', key: '' }],
    });
  };

  const removeField = (idx: number) => {
    onUpdateNode(node.id, { fields: fields.filter((_, i) => i !== idx) });
  };

  return (
    <div className="p-5 space-y-4 text-xs overflow-y-auto">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold">Node Properties</h3>
        <button
          type="button"
          onClick={() => onDeleteNode(node.id)}
          className="inline-flex items-center gap-1 px-2 py-1 rounded text-rose-500 hover:bg-rose-500/10"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete</span>
        </button>
      </div>

      <div>
        <label className="block font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
          Label
        </label>
        <input
          type="text"
          value={node.data.label || ''}
          onChange={(e) => onUpdateNode(node.id, { label: e.target.value })}
          className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
          Subtitle / Technology
        </label>
        <input
          type="text"
          value={node.data.subtitle || ''}
          onChange={(e) => onUpdateNode(node.id, { subtitle: e.target.value })}
          placeholder="e.g. Node.js · Port 8080"
          className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
          Shape
        </label>
        <select
          value={node.data.shape || 'rectangle'}
          onChange={(e) => onUpdateNode(node.id, { shape: e.target.value as NodeShape })}
          className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {SHAPES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block font-medium text-zinc-600 dark:text-zinc-400 mb-2">
          Accent Color
        </label>
        <div className="grid grid-cols-7 gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.label}
              onClick={() => onUpdateNode(node.id, { accentColor: c.value })}
              className={`h-7 rounded-md flex items-center justify-center border transition-all ${
                (node.data.accentColor || 'blue') === c.value
                  ? 'border-zinc-950 dark:border-white scale-105'
                  : 'border-transparent opacity-75 hover:opacity-100'
              }`}
            >
              <span className={`w-4 h-4 rounded-full ${c.swatch}`} />
            </button>
          ))}
        </div>
      </div>

      {node.data.shape === 'erd' && (
        <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">Entity Columns</span>
            <button
              type="button"
              onClick={addField}
              className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
            >
              <Plus className="w-3 h-3" />
              Add Column
            </button>
          </div>
          <div className="space-y-1.5">
            {fields.map((field, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-1 items-center">
                <select
                  value={field.key || ''}
                  onChange={(e) =>
                    updateField(idx, { key: e.target.value as ErdField['key'] })
                  }
                  className="col-span-3 px-1.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono text-[11px]"
                >
                  <option value="">—</option>
                  <option value="PK">PK</option>
                  <option value="FK">FK</option>
                </select>
                <input
                  value={field.name}
                  onChange={(e) => updateField(idx, { name: e.target.value })}
                  placeholder="name"
                  className="col-span-4 px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono text-[11px]"
                />
                <input
                  value={field.type}
                  onChange={(e) => updateField(idx, { type: e.target.value })}
                  placeholder="type"
                  className="col-span-4 px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => removeField(idx)}
                  className="col-span-1 text-zinc-400 hover:text-rose-500 flex justify-center"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <label className="block font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
          Component Notes
        </label>
        <textarea
          rows={3}
          value={node.data.notes || ''}
          onChange={(e) => onUpdateNode(node.id, { notes: e.target.value })}
          placeholder="Optional architectural notes..."
          className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
    </div>
  );
}
