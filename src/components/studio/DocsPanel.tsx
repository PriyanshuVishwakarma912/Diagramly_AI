import React, { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Bold, Code, Eye, Heading1, Heading2, List, Pencil, FileCheck } from 'lucide-react';

interface DocsPanelProps {
  documentation: string;
  onChange: (value: string) => void;
}

export function DocsPanel({ documentation, onChange }: DocsPanelProps) {
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertSnippet = (prefix: string, suffix = '') => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${documentation}\n${prefix}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = documentation.slice(start, end);
    const next =
      documentation.slice(0, start) +
      prefix +
      (selected || '') +
      suffix +
      documentation.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + prefix.length + selected.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold">Technical Documentation</h3>
          <div className="flex items-center gap-1 p-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md">
            <button
              type="button"
              onClick={() => setMode('write')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded ${
                mode === 'write'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500'
              }`}
            >
              <Pencil className="w-3 h-3" />
              Write
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded ${
                mode === 'preview'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500'
              }`}
            >
              <Eye className="w-3 h-3" />
              Preview
            </button>
          </div>
        </div>

        {mode === 'write' && (
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              title="Heading 1"
              onClick={() => insertSnippet('\n# ')}
              className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
            >
              <Heading1 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Heading 2"
              onClick={() => insertSnippet('\n## ')}
              className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
            >
              <Heading2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Bold"
              onClick={() => insertSnippet('**', '**')}
              className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Bullet List"
              onClick={() => insertSnippet('\n- ')}
              className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Code Block"
              onClick={() => insertSnippet('\n```\n', '\n```\n')}
              className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
            >
              <Code className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                insertSnippet(
                  '\n## Architecture Decision Record (ADR)\n- **Context**: \n- **Decision**: \n- **Consequences**: \n'
                )
              }
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 ml-auto"
            >
              <FileCheck className="w-3 h-3" />
              Insert ADR
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 p-4 overflow-y-auto">
        {mode === 'write' ? (
          <textarea
            ref={textareaRef}
            value={documentation}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Document your system overview, data flow, API contracts, and architecture decisions..."
            className="w-full h-full min-h-[360px] bg-transparent text-xs leading-relaxed font-sans focus:outline-none resize-none"
          />
        ) : (
          <div className="prose prose-sm dark:prose-invert max-w-none text-xs leading-relaxed space-y-3 [&_h1]:text-base [&_h1]:font-bold [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:mt-4 [&_ul]:list-disc [&_ul]:pl-5 [&_code]:font-mono [&_code]:bg-zinc-100 dark:[&_code]:bg-zinc-800 [&_code]:px-1 [&_code]:rounded [&_pre]:p-3 [&_pre]:rounded-lg [&_pre]:bg-zinc-900 [&_pre]:text-zinc-100">
            {documentation.trim() ? (
              <ReactMarkdown>{documentation}</ReactMarkdown>
            ) : (
              <p className="text-zinc-500">No technical documentation written yet.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
