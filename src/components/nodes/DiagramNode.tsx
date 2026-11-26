import React, { useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Cloud, Cpu, Database, Server, Table2, User } from 'lucide-react';
import type { AccentColor, DiagramNodeData } from '../../types/diagram';

const ACCENT_MAP: Record<
  AccentColor,
  { border: string; ring: string; bg: string; icon: string; headerBg: string }
> = {
  blue: {
    border: 'border-blue-500/45 dark:border-blue-400/45',
    ring: 'ring-blue-500',
    bg: 'bg-blue-50/70 dark:bg-blue-950/25',
    icon: 'text-blue-600 dark:text-blue-400',
    headerBg: 'bg-blue-500/10 dark:bg-blue-500/15',
  },
  emerald: {
    border: 'border-emerald-500/45 dark:border-emerald-400/45',
    ring: 'ring-emerald-500',
    bg: 'bg-emerald-50/70 dark:bg-emerald-950/25',
    icon: 'text-emerald-600 dark:text-emerald-400',
    headerBg: 'bg-emerald-500/10 dark:bg-emerald-500/15',
  },
  amber: {
    border: 'border-amber-500/45 dark:border-amber-400/45',
    ring: 'ring-amber-500',
    bg: 'bg-amber-50/70 dark:bg-amber-950/25',
    icon: 'text-amber-600 dark:text-amber-400',
    headerBg: 'bg-amber-500/10 dark:bg-amber-500/15',
  },
  rose: {
    border: 'border-rose-500/45 dark:border-rose-400/45',
    ring: 'ring-rose-500',
    bg: 'bg-rose-50/70 dark:bg-rose-950/25',
    icon: 'text-rose-600 dark:text-rose-400',
    headerBg: 'bg-rose-500/10 dark:bg-rose-500/15',
  },
  violet: {
    border: 'border-violet-500/45 dark:border-violet-400/45',
    ring: 'ring-violet-500',
    bg: 'bg-violet-50/70 dark:bg-violet-950/25',
    icon: 'text-violet-600 dark:text-violet-400',
    headerBg: 'bg-violet-500/10 dark:bg-violet-500/15',
  },
  cyan: {
    border: 'border-cyan-500/45 dark:border-cyan-400/45',
    ring: 'ring-cyan-500',
    bg: 'bg-cyan-50/70 dark:bg-cyan-950/25',
    icon: 'text-cyan-600 dark:text-cyan-400',
    headerBg: 'bg-cyan-500/10 dark:bg-cyan-500/15',
  },
  slate: {
    border: 'border-zinc-400/60 dark:border-zinc-600/70',
    ring: 'ring-zinc-500',
    bg: 'bg-zinc-100/80 dark:bg-zinc-900/80',
    icon: 'text-zinc-600 dark:text-zinc-300',
    headerBg: 'bg-zinc-500/10 dark:bg-zinc-500/15',
  },
};

export function DiagramNode({ id, data, selected }: NodeProps) {
  const nodeData = data as DiagramNodeData & {
    onLabelChange?: (nodeId: string, newLabel: string) => void;
  };
  const shape = nodeData.shape || 'rectangle';
  const accent = ACCENT_MAP[nodeData.accentColor || 'blue'] || ACCENT_MAP.blue;

  const [editing, setEditing] = useState(false);
  const [draftLabel, setDraftLabel] = useState(nodeData.label || '');

  const commitEdit = () => {
    setEditing(false);
    const trimmed = draftLabel.trim();
    if (trimmed && trimmed !== nodeData.label && nodeData.onLabelChange) {
      nodeData.onLabelChange(id, trimmed);
    } else {
      setDraftLabel(nodeData.label || '');
    }
  };

  const handleStyle =
    '!w-2.5 !h-2.5 !bg-blue-500 !border-2 !border-white dark:!border-zinc-950 opacity-75 hover:opacity-100 transition-opacity';

  const handles = (
    <>
      <Handle id="top" type="target" position={Position.Top} className={handleStyle} />
      <Handle id="left" type="target" position={Position.Left} className={handleStyle} />
      <Handle id="right" type="source" position={Position.Right} className={handleStyle} />
      <Handle id="bottom" type="source" position={Position.Bottom} className={handleStyle} />
    </>
  );

  // ERD Table Node
  if (shape === 'erd') {
    const fields = nodeData.fields && nodeData.fields.length > 0
      ? nodeData.fields
      : [{ name: 'id', type: 'uuid', key: 'PK' as const }];

    return (
      <div
        onDoubleClick={() => {
          setDraftLabel(nodeData.label || '');
          setEditing(true);
        }}
        className={`min-w-[210px] rounded-lg border bg-white dark:bg-[#111114] text-zinc-900 dark:text-zinc-100 shadow-sm transition-shadow ${
          accent.border
        } ${selected ? `ring-2 ${accent.ring}` : ''}`}
      >
        {handles}
        <div className={`px-3 py-2 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2 rounded-t-lg ${accent.headerBg}`}>
          <Table2 className={`w-3.5 h-3.5 shrink-0 ${accent.icon}`} />
          {editing ? (
            <input
              autoFocus
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitEdit();
                if (e.key === 'Escape') {
                  setDraftLabel(nodeData.label || '');
                  setEditing(false);
                }
              }}
              className="nodrag w-full bg-transparent text-xs font-semibold font-mono focus:outline-none"
            />
          ) : (
            <span className="text-xs font-semibold font-mono truncate">{nodeData.label}</span>
          )}
        </div>
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80 px-3 py-1">
          {fields.map((f, i) => (
            <div key={i} className="flex items-center justify-between gap-4 py-1 text-[11px] font-mono">
              <div className="flex items-center gap-1.5 min-w-0">
                {f.key ? (
                  <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 w-5 shrink-0">
                    {f.key}
                  </span>
                ) : (
                  <span className="w-5 shrink-0" />
                )}
                <span className="truncate text-zinc-800 dark:text-zinc-200">{f.name}</span>
              </div>
              <span className="text-zinc-500 dark:text-zinc-400 shrink-0">{f.type}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Diamond Decision Node
  if (shape === 'diamond') {
    return (
      <div
        onDoubleClick={() => {
          setDraftLabel(nodeData.label || '');
          setEditing(true);
        }}
        className="relative w-36 h-36 flex items-center justify-center"
      >
        {handles}
        <div
          className={`absolute inset-3 rotate-45 rounded-lg border bg-white dark:bg-[#111114] ${
            accent.border
          } ${accent.bg} ${selected ? `ring-2 ${accent.ring}` : ''}`}
        />
        <div className="relative z-10 px-4 text-center max-w-[120px]">
          {editing ? (
            <input
              autoFocus
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitEdit();
                if (e.key === 'Escape') setEditing(false);
              }}
              className="nodrag w-full bg-transparent text-center text-xs font-semibold focus:outline-none"
            />
          ) : (
            <>
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 leading-tight">
                {nodeData.label}
              </div>
              {nodeData.subtitle && (
                <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                  {nodeData.subtitle}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  // Circle / Event Node
  if (shape === 'circle') {
    return (
      <div
        onDoubleClick={() => {
          setDraftLabel(nodeData.label || '');
          setEditing(true);
        }}
        className={`w-32 h-32 rounded-full border flex flex-col items-center justify-center p-3 text-center bg-white dark:bg-[#111114] ${
          accent.border
        } ${accent.bg} ${selected ? `ring-2 ${accent.ring}` : ''}`}
      >
        {handles}
        {editing ? (
          <input
            autoFocus
            value={draftLabel}
            onChange={(e) => setDraftLabel(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit();
              if (e.key === 'Escape') setEditing(false);
            }}
            className="nodrag w-full bg-transparent text-center text-xs font-semibold focus:outline-none"
          />
        ) : (
          <>
            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 leading-tight">
              {nodeData.label}
            </div>
            {nodeData.subtitle && (
              <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2">
                {nodeData.subtitle}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // Group Container Node
  if (shape === 'group') {
    return (
      <div
        onDoubleClick={() => {
          setDraftLabel(nodeData.label || '');
          setEditing(true);
        }}
        className={`min-w-[220px] min-h-[100px] rounded-xl border-2 border-dashed p-3 bg-zinc-100/40 dark:bg-zinc-900/30 ${
          accent.border
        } ${selected ? `ring-2 ${accent.ring}` : ''}`}
      >
        {handles}
        {editing ? (
          <input
            autoFocus
            value={draftLabel}
            onChange={(e) => setDraftLabel(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit();
              if (e.key === 'Escape') setEditing(false);
            }}
            className="nodrag w-full bg-transparent text-xs font-semibold focus:outline-none"
          />
        ) : (
          <div>
            <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">{nodeData.label}</div>
            {nodeData.subtitle && (
              <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                {nodeData.subtitle}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // Sticky Note Node
  if (shape === 'sticky') {
    const isDefaultAmber = !nodeData.accentColor || nodeData.accentColor === 'amber' || nodeData.accentColor === 'blue';
    const stickyBg = isDefaultAmber
      ? 'bg-amber-100/95 dark:bg-amber-950/60 border-amber-400/70 dark:border-amber-500/50 text-amber-950 dark:text-amber-100'
      : `${accent.bg} ${accent.border} text-zinc-900 dark:text-zinc-100`;

    return (
      <div
        onDoubleClick={() => {
          setDraftLabel(nodeData.label || '');
          setEditing(true);
        }}
        className={`min-w-[180px] max-w-[260px] min-h-[110px] rounded-lg border p-3.5 shadow-sm flex flex-col justify-between transition-shadow ${stickyBg} ${
          selected ? `ring-2 ${accent.ring}` : ''
        }`}
      >
        {handles}
        <div>
          <div className="text-[10px] font-mono uppercase tracking-wider opacity-60 mb-1.5">
            Note
          </div>
          {editing ? (
            <textarea
              autoFocus
              rows={3}
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  commitEdit();
                }
                if (e.key === 'Escape') {
                  setDraftLabel(nodeData.label || '');
                  setEditing(false);
                }
              }}
              className="nodrag w-full bg-transparent text-xs font-medium leading-relaxed focus:outline-none resize-none"
            />
          ) : (
            <div className="text-xs font-medium leading-relaxed whitespace-pre-wrap break-words">
              {nodeData.label}
            </div>
          )}
        </div>
        {nodeData.subtitle && !editing && (
          <div className="mt-2 pt-1.5 border-t border-black/10 dark:border-white/10 text-[10px] opacity-75 truncate">
            {nodeData.subtitle}
          </div>
        )}
      </div>
    );
  }

  // Canvas Text Label Node
  if (shape === 'text') {
    return (
      <div
        onDoubleClick={() => {
          setDraftLabel(nodeData.label || '');
          setEditing(true);
        }}
        className={`group min-w-[96px] max-w-[300px] px-2.5 py-1.5 rounded-md border transition-colors ${
          selected
            ? `border-blue-500/70 bg-blue-500/5 ring-2 ${accent.ring}`
            : 'border-transparent hover:border-zinc-400/50 dark:hover:border-zinc-600/60'
        }`}
      >
        {handles}
        {editing ? (
          <input
            autoFocus
            value={draftLabel}
            onChange={(e) => setDraftLabel(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit();
              if (e.key === 'Escape') {
                setDraftLabel(nodeData.label || '');
                setEditing(false);
              }
            }}
            className="nodrag w-full bg-transparent text-sm font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none"
          />
        ) : (
          <div>
            <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap break-words">
              {nodeData.label}
            </div>
            {nodeData.subtitle && (
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                {nodeData.subtitle}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // Standard Rectangular / Rounded / Cylinder / Cloud / Actor / Server Nodes
  const shapeRadius =
    shape === 'rounded' || shape === 'actor'
      ? 'rounded-full px-5'
      : shape === 'cylinder'
      ? 'rounded-2xl border-t-4'
      : 'rounded-lg';

  const renderShapeIcon = () => {
    if (shape === 'cylinder') return <Database className={`w-4 h-4 shrink-0 ${accent.icon}`} />;
    if (shape === 'cloud') return <Cloud className={`w-4 h-4 shrink-0 ${accent.icon}`} />;
    if (shape === 'actor') return <User className={`w-4 h-4 shrink-0 ${accent.icon}`} />;
    if (shape === 'server') return <Server className={`w-4 h-4 shrink-0 ${accent.icon}`} />;
    if (shape === 'rectangle') return <Cpu className={`w-4 h-4 shrink-0 ${accent.icon}`} />;
    return null;
  };

  return (
    <div
      onDoubleClick={() => {
        setDraftLabel(nodeData.label || '');
        setEditing(true);
      }}
      className={`min-w-[168px] max-w-[240px] border px-3.5 py-2.5 bg-white dark:bg-[#111114] text-zinc-900 dark:text-zinc-100 transition-shadow ${shapeRadius} ${
        accent.border
      } ${accent.bg} ${selected ? `ring-2 ${accent.ring}` : ''}`}
    >
      {handles}
      <div className="flex items-center gap-2.5">
        {renderShapeIcon()}
        <div className="min-w-0 flex-1">
          {editing ? (
            <input
              autoFocus
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitEdit();
                if (e.key === 'Escape') {
                  setDraftLabel(nodeData.label || '');
                  setEditing(false);
                }
              }}
              className="nodrag w-full bg-transparent text-xs font-semibold focus:outline-none"
            />
          ) : (
            <>
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {nodeData.label}
              </div>
              {nodeData.subtitle && (
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {nodeData.subtitle}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
