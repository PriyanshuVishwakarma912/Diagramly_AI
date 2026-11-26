import React, { useState } from 'react';
import { ArrowRight, Code2, FileText, Layers, Play, Sparkles, Sun, Moon } from 'lucide-react';
import { DIAGRAM_TEMPLATES } from '../data/templates';
import { DIAGRAM_TYPE_LABELS } from '../types/diagram';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

interface LandingPageProps {
  onGetStarted: () => void;
  onTryDemo: (templateId?: string) => void;
  onGoDashboard: () => void;
}

export function LandingPage({ onGetStarted, onTryDemo, onGoDashboard }: LandingPageProps) {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [selectedExampleId, setSelectedExampleId] = useState(DIAGRAM_TEMPLATES[0].id);

  const showcaseExamples = DIAGRAM_TEMPLATES.slice(0, 4);
  const activeExample =
    showcaseExamples.find((t) => t.id === selectedExampleId) || showcaseExamples[0];

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-zinc-200 dark:border-zinc-800/80 bg-zinc-50/90 dark:bg-[#09090B]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0"
          >
            Diagramly AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600 dark:text-zinc-400">
            <a
              href="#capabilities"
              className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#examples"
              className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Examples
            </a>
            <a
              href="#workflow"
              className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Diagram-as-Code
            </a>
            <a
              href="#documentation"
              className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Documentation
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={user ? onGoDashboard : onGetStarted}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Dashboard' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-blue-600 dark:text-blue-400 mb-4">
                Technical Architecture, Mermaid Code & Engineering Docs
              </p>
              <h1
                className="font-display font-bold tracking-tight text-zinc-950 dark:text-white leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', textWrap: 'balance' }}
              >
                Design systems visually. Document everything together.
              </h1>
              <p className="mt-6 text-base md:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xl">
                Diagramly AI combines an interactive React Flow canvas, bidirectional Mermaid
                syntax, structured technical documentation, and Gemini-powered architecture
                synthesis in one workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={user ? onGoDashboard : onGetStarted}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{user ? 'Go to Workspace' : 'Get Started'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onTryDemo()}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4" />
                  <span>Try Demo</span>
                </button>
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle color theme"
                  className="inline-flex items-center gap-2 px-3.5 py-3 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
                </button>
              </div>

              <div className="mt-10 pt-8 border-t border-zinc-200 dark:border-zinc-800/80 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span>7 Diagram Types</span>
                <span aria-hidden="true">·</span>
                <span>Bidirectional Mermaid.js</span>
                <span aria-hidden="true">·</span>
                <span>AI Architecture Assistant</span>
                <span aria-hidden="true">·</span>
                <span>PNG, SVG & PDF Export</span>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-900 overflow-hidden flex flex-col">
                <img
                  src="/src/assets/images/hero_architecture_studio_1795547004641.jpg"
                  alt="Diagramly AI isometric system architecture studio preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full min-h-[320px] object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Example Diagrams Section */}
        <section
          id="examples"
          className="border-t border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#0D0D10] py-20"
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div>
                <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
                  Example architectures ready to edit
                </h2>
                <p className="mt-2 text-sm md:text-base text-zinc-600 dark:text-zinc-400 max-w-2xl">
                  Switch between real templates—every node, connection, Mermaid block, and
                  architecture document opens directly inside the live studio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onTryDemo(activeExample.id)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 self-start md:self-auto"
              >
                <span>Open Example in Studio</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Interactive Segmented Tabs */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg mb-8 w-fit">
              {showcaseExamples.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedExampleId(tpl.id)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedExampleId === tpl.id
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {tpl.title}
                </button>
              ))}
            </div>

            {/* Example Inspection Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#09090B] p-6">
                <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-zinc-200 dark:border-zinc-800">
                  <div>
                    <h3 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
                      {activeExample.title}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                      {DIAGRAM_TYPE_LABELS[activeExample.diagramType]} · {activeExample.nodes.length} nodes · {activeExample.edges.length} connections
                    </p>
                  </div>
                </div>

                {/* Live Node Graph Preview */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {activeExample.nodes.map((node) => (
                    <div
                      key={node.id}
                      className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-3.5"
                    >
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {node.data.label}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 truncate">
                        {node.data.subtitle || node.data.shape}
                      </div>
                    </div>
                  ))}
                </div>

                <p className="mt-5 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {activeExample.description}
                </p>
              </div>

              <div className="lg:col-span-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-zinc-100 p-6 flex flex-col">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800">
                  <span className="text-xs font-mono text-zinc-400">Mermaid Diagram-as-Code</span>
                  <span className="text-xs font-mono text-blue-400">Synchronized</span>
                </div>
                <pre className="text-xs font-mono text-zinc-300 overflow-x-auto leading-relaxed flex-1 whitespace-pre-wrap">
                  {activeExample.mermaidCode}
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section id="capabilities" className="max-w-7xl mx-auto px-6 py-20">
          <div className="max-w-2xl mb-12">
            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
              Built for real engineering workflows
            </h2>
            <p className="mt-3 text-sm md:text-base text-zinc-600 dark:text-zinc-400">
              Every diagram, prompt, Mermaid definition, and technical decision lives in one
              coherent project record.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] overflow-hidden flex flex-col">
              <div className="p-6 md:p-8 flex-1">
                <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 text-sm font-medium mb-3">
                  <Layers className="w-4 h-4" />
                  <span>01. Interactive Infinite Canvas</span>
                </div>
                <h3 className="font-display text-xl font-semibold text-zinc-950 dark:text-white">
                  Drag-and-drop React Flow editor with full keyboard precision
                </h3>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Create flowcharts, cloud topologies, ERDs, network maps, and process diagrams with
                  10 custom node shapes, undo/redo history, copy/paste, minimap, and inline label
                  editing.
                </p>
              </div>
              <div className="h-56 border-t border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <img
                  src="/src/assets/images/showcase_system_nodes_1795547003986.jpg"
                  alt="Modular system architecture nodes visual"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 md:p-8 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 text-sm font-medium mb-3">
                  <Sparkles className="w-4 h-4" />
                  <span>02. Prompt-to-Diagram AI</span>
                </div>
                <h3 className="font-display text-xl font-semibold text-zinc-950 dark:text-white">
                  Generate and refine architectures with Gemini
                </h3>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Describe any system in plain English to generate structured, editable nodes and
                  connections—then ask the AI Assistant to add components, find missing links, or
                  draft engineering docs.
                </p>
              </div>
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70 p-4 text-xs font-mono text-zinc-700 dark:text-zinc-300 leading-relaxed">
                "Create a food delivery application architecture with a mobile frontend, API
                backend, user database, restaurant database, and payment gateway."
              </div>
            </div>

            <div
              id="workflow"
              className="lg:col-span-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 md:p-8"
            >
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 text-sm font-medium mb-3">
                <Code2 className="w-4 h-4" />
                <span>03. Bidirectional Diagram-as-Code</span>
              </div>
              <h3 className="font-display text-xl font-semibold text-zinc-950 dark:text-white">
                Mermaid syntax synced with visual editing
              </h3>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Write Mermaid flowcharts, ERDs, or sequence diagrams directly in the code tab,
                render native Mermaid SVGs, or convert Mermaid definitions straight onto the
                editable canvas.
              </p>
            </div>

            <div
              id="documentation"
              className="lg:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] overflow-hidden grid grid-cols-1 md:grid-cols-12"
            >
              <div className="md:col-span-7 p-6 md:p-8 flex flex-col justify-center">
                <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 text-sm font-medium mb-3">
                  <FileText className="w-4 h-4" />
                  <span>04. Side-by-Side Technical Docs & Export</span>
                </div>
                <h3 className="font-display text-xl font-semibold text-zinc-950 dark:text-white">
                  Architecture Decision Records & instant PDF export
                </h3>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Author headings, lists, and architecture decisions next to your diagram, then
                  export crisp PNG, SVG, or combined PDF specification packets.
                </p>
              </div>
              <div className="md:col-span-5 h-52 md:h-auto border-t md:border-t-0 md:border-l border-zinc-200 dark:border-zinc-800">
                <img
                  src="/src/assets/images/showcase_docs_blueprint_1795547006007.jpg"
                  alt="Technical documentation and engineering workspace"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800/80 py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="font-medium text-zinc-800 dark:text-zinc-200">Diagramly AI</div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => onTryDemo()} className="hover:text-zinc-900 dark:hover:text-white">
              Try Guest Sandbox
            </button>
            <button type="button" onClick={onGetStarted} className="hover:text-zinc-900 dark:hover:text-white">
              Sign In
            </button>
          </div>
          <div>Visual Diagramming & Technical Documentation</div>
        </div>
      </footer>
    </div>
  );
}
