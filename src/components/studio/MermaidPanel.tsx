import React, { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';
import { ArrowDownToLine, RefreshCw } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface MermaidPanelProps {
  mermaidCode: string;
  onChangeCode: (code: string) => void;
  onSyncFromCanvas: () => void;
  onApplyToCanvas: () => void;
  onSvgGenerated?: (svg: string | null) => void;
}

export function MermaidPanel({
  mermaidCode,
  onChangeCode,
  onSyncFromCanvas,
  onApplyToCanvas,
  onSvgGenerated,
}: MermaidPanelProps) {
  const { theme } = useTheme();
  const renderId = useId().replace(/:/g, '_');
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [renderError, setRenderError] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    async function renderMermaid() {
      const trimmed = mermaidCode.trim();
      if (!trimmed) {
        setSvgMarkup('');
        setRenderError('');
        onSvgGenerated?.(null);
        return;
      }
      try {
        mermaid.initialize({
          startOnLoad: false,
          theme: theme === 'dark' ? 'dark' : 'default',
          securityLevel: 'strict',
          suppressErrorRendering: true,
          fontFamily: 'DM Sans, sans-serif',
        });
        const { svg } = await mermaid.render(`mmd_${renderId}_${Date.now()}`, trimmed);
        if (!cancelled) {
          setSvgMarkup(svg);
          setRenderError('');
          onSvgGenerated?.(svg);
        }
      } catch (err) {
        if (!cancelled) {
          setRenderError(
            err instanceof Error ? err.message : 'Invalid Mermaid syntax.'
          );
          onSvgGenerated?.(null);
        }
      }
    }
    const timer = setTimeout(renderMermaid, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mermaidCode, theme, renderId, onSvgGenerated]);

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold">Mermaid Diagram-as-Code</h3>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onSyncFromCanvas}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>From Canvas</span>
          </button>
          <button
            type="button"
            onClick={onApplyToCanvas}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            <span>Apply to Canvas</span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col min-h-0">
        <div className="h-1/2 border-b border-zinc-200 dark:border-zinc-800 p-3 flex flex-col">
          <label className="text-[11px] font-medium text-zinc-500 mb-1.5">
            Mermaid Syntax (flowchart, erDiagram, sequenceDiagram)
          </label>
          <textarea
            value={mermaidCode}
            onChange={(e) => onChangeCode(e.target.value)}
            spellCheck={false}
            className="flex-1 w-full p-3 text-xs font-mono leading-relaxed rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
        </div>

        <div className="h-1/2 p-3 flex flex-col overflow-auto">
          <div className="text-[11px] font-medium text-zinc-500 mb-2">
            Native Mermaid Preview
          </div>
          {renderError ? (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] font-mono text-amber-600 dark:text-amber-400">
              {renderError}
            </div>
          ) : svgMarkup ? (
            <div
              className="flex-1 flex items-center justify-center overflow-auto rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090B] p-3 [&_svg]:max-w-full [&_svg]:h-auto"
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          ) : (
            <div className="text-xs text-zinc-500">Enter Mermaid syntax to preview.</div>
          )}
        </div>
      </div>
    </div>
  );
}
