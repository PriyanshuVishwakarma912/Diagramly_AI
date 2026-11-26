import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  FileText,
  GitBranch,
  Link2,
  Loader2,
  MessageSquare,
  PlusCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  AiAssistAction,
  AiAssistResponse,
  DiagramType,
  SerializedEdge,
  SerializedNode,
} from '../../types/diagram';
import { apiRequest } from '../../utils/api';

interface AiAssistantPanelProps {
  diagramType: DiagramType;
  nodes: SerializedNode[];
  edges: SerializedEdge[];
  documentation: string;
  onApplyGeneratedDiagram: (result: {
    title?: string;
    diagramType?: DiagramType;
    nodes: SerializedNode[];
    edges: SerializedEdge[];
    mermaidCode?: string;
    documentation?: string;
  }) => void;
  onApplyDocumentation: (doc: string) => void;
}

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  canApplyCanvas?: boolean;
  nodes?: SerializedNode[];
  edges?: SerializedEdge[];
  mermaidCode?: string;
  documentation?: string;
}

const SAMPLE_PROMPT =
  'Create a food delivery application architecture with a mobile frontend, API backend, user database, restaurant database, and payment gateway.';

export function AiAssistantPanel({
  diagramType,
  nodes,
  edges,
  documentation,
  onApplyGeneratedDiagram,
  onApplyDocumentation,
}: AiAssistantPanelProps) {
  const [promptInput, setPromptInput] = useState('');
  const [assistInput, setAssistInput] = useState('');
  const [generating, setGenerating] = useState(false);
  const [assisting, setAssisting] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<ChatEntry[]>([]);

  const handleGenerateDiagram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptInput.trim()) return;
    setError('');
    setGenerating(true);
    try {
      const res = await apiRequest<{
        title: string;
        description: string;
        diagramType: DiagramType;
        nodes: SerializedNode[];
        edges: SerializedEdge[];
        mermaidCode: string;
        documentation: string;
      }>('/api/ai/generate', {
        method: 'POST',
        body: JSON.stringify({ prompt: promptInput.trim() }),
      });
      onApplyGeneratedDiagram({
        title: res.title,
        diagramType: res.diagramType,
        nodes: res.nodes,
        edges: res.edges,
        mermaidCode: res.mermaidCode,
        documentation: res.documentation,
      });
      setHistory((prev) => [
        ...prev,
        { id: `u_${Date.now()}`, role: 'user', text: `Generate diagram: ${promptInput.trim()}` },
        {
          id: `a_${Date.now() + 1}`,
          role: 'assistant',
          text: `Generated **${res.title}** with ${res.nodes.length} editable components and ${res.edges.length} connections.`,
        },
      ]);
      setPromptInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Diagram generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const triggerAssist = async (action: AiAssistAction, customPrompt?: string) => {
    setError('');
    setAssisting(true);
    const labelMap: Record<AiAssistAction, string> = {
      explain: 'Explain this diagram',
      'add-component': customPrompt || 'Add a caching or queue component to this architecture',
      improve: 'Improve this architecture',
      'missing-connections': 'Find missing connections',
      'convert-flowchart': 'Convert this diagram into a flowchart',
      'generate-docs': 'Generate technical documentation',
      custom: customPrompt || '',
    };

    setHistory((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', text: labelMap[action] },
    ]);

    try {
      const res = await apiRequest<AiAssistResponse>('/api/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          action,
          prompt: customPrompt,
          diagramType,
          nodes,
          edges,
          documentation,
        }),
      });

      if (res.updatedNodes && res.updatedEdges) {
        onApplyGeneratedDiagram({
          nodes: res.updatedNodes,
          edges: res.updatedEdges,
          mermaidCode: res.mermaidCode,
          diagramType: action === 'convert-flowchart' ? 'flowchart' : undefined,
        });
      }
      if (res.documentation) {
        onApplyDocumentation(res.documentation);
      }

      setHistory((prev) => [
        ...prev,
        {
          id: `a_${Date.now() + 1}`,
          role: 'assistant',
          text: res.message,
          canApplyCanvas: Boolean(res.updatedNodes && res.updatedEdges),
          nodes: res.updatedNodes,
          edges: res.updatedEdges,
          mermaidCode: res.mermaidCode,
          documentation: res.documentation,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI assistant request failed.');
    } finally {
      setAssisting(false);
    }
  };

  const handleAssistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assistInput.trim()) return;
    const query = assistInput.trim();
    setAssistInput('');
    triggerAssist('custom', query);
  };

  const quickActions: Array<{
    action: AiAssistAction;
    label: string;
    icon: React.ReactNode;
  }> = [
    { action: 'explain', label: 'Explain diagram', icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { action: 'add-component', label: 'Add component', icon: <PlusCircle className="w-3.5 h-3.5" /> },
    { action: 'improve', label: 'Improve architecture', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { action: 'missing-connections', label: 'Find missing links', icon: <Link2 className="w-3.5 h-3.5" /> },
    { action: 'convert-flowchart', label: 'Convert to flowchart', icon: <GitBranch className="w-3.5 h-3.5" /> },
    { action: 'generate-docs', label: 'Generate docs', icon: <FileText className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Prompt-to-Diagram Generator */}
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-blue-500" />
            <span>AI Diagram Generator</span>
          </h3>
          <button
            type="button"
            onClick={() => setPromptInput(SAMPLE_PROMPT)}
            className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
          >
            Load sample prompt
          </button>
        </div>
        <form onSubmit={handleGenerateDiagram} className="space-y-2">
          <textarea
            rows={3}
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder="Describe a system, flowchart, or database schema..."
            className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
          <button
            type="submit"
            disabled={generating || !promptInput.trim()}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wand2 className="w-3.5 h-3.5" />
            )}
            <span>{generating ? 'Synthesizing Diagram...' : 'Generate Editable Diagram'}</span>
          </button>
        </form>
      </div>

      {/* Assistant Quick Actions */}
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800">
        <div className="text-[11px] font-medium text-zinc-500 mb-2">
          Assistant Actions on Active Canvas
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {quickActions.map((qa) => (
            <button
              key={qa.action}
              type="button"
              disabled={assisting}
              onClick={() => triggerAssist(qa.action)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-50 text-left transition-colors"
            >
              <span className="text-blue-500 shrink-0">{qa.icon}</span>
              <span className="truncate">{qa.label}</span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mx-4 mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-500">
          {error}
        </div>
      )}

      {/* Assistant Thread */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {history.length === 0 ? (
          <div className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            Ask the AI Assistant to critique your architecture, add components, connect missing
            dependencies, or draft technical documentation from your canvas.
          </div>
        ) : (
          history.map((item) => (
            <div
              key={item.id}
              className={`rounded-lg p-3 text-xs leading-relaxed ${
                item.role === 'user'
                  ? 'bg-blue-600/10 border border-blue-500/20 text-zinc-900 dark:text-zinc-100 ml-4'
                  : 'bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 mr-2'
              }`}
            >
              <div className="prose prose-xs dark:prose-invert max-w-none [&_p]:mb-1.5 [&_ul]:list-disc [&_ul]:pl-4">
                <ReactMarkdown>{item.text}</ReactMarkdown>
              </div>
              {item.documentation && (
                <div className="mt-2 pt-2 border-t border-zinc-200 dark:border-zinc-800 text-[11px] text-emerald-600 dark:text-emerald-400">
                  Updated Technical Documentation tab.
                </div>
              )}
            </div>
          ))
        )}
        {assisting && (
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Analyzing diagram...</span>
          </div>
        )}
      </div>

      {/* Custom Prompt Input */}
      <form
        onSubmit={handleAssistSubmit}
        className="p-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2"
      >
        <input
          type="text"
          value={assistInput}
          onChange={(e) => setAssistInput(e.target.value)}
          placeholder="Ask AI about this diagram..."
          className="flex-1 px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={assisting || !assistInput.trim()}
          className="p-2 rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
