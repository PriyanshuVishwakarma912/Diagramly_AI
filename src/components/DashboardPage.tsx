import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  FolderOpen,
  LayoutGrid,
  Loader2,
  LogOut,
  Moon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { DIAGRAM_TEMPLATES } from '../data/templates';
import { DIAGRAM_TYPE_LABELS, type DiagramProject, type DiagramType } from '../types/diagram';
import { apiRequest } from '../utils/api';

interface DashboardPageProps {
  onOpenProject: (project: DiagramProject) => void;
  onOpenSandbox: () => void;
  onGoLanding: () => void;
}

export function DashboardPage({ onOpenProject, onOpenSandbox, onGoLanding }: DashboardPageProps) {
  const { user, logout, refreshUser } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [projects, setProjects] = useState<DiagramProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<DiagramType | 'all'>('all');

  // Rename & delete inline state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createTitle, setCreateTitle] = useState('');
  const [createType, setCreateType] = useState<DiagramType>('software-architecture');
  const [createMode, setCreateMode] = useState<'blank' | 'template' | 'ai'>('template');
  const [aiPrompt, setAiPrompt] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // Profile modal state
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileName, setProfileName] = useState(user?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ projects: DiagramProject[] }>('/api/projects');
      setProjects(res.projects);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesType = typeFilter === 'all' || p.diagramType === typeFilter;
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        DIAGRAM_TYPE_LABELS[p.diagramType].toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [projects, searchQuery, typeFilter]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      let payload: Partial<DiagramProject> & { title: string; diagramType: DiagramType } = {
        title: createTitle.trim() || `Untitled ${DIAGRAM_TYPE_LABELS[createType]}`,
        diagramType: createType,
        nodes: [],
        edges: [],
        drawings: [],
        mermaidCode: 'flowchart LR\n  A[Start] --> B[Component]',
        documentation: `# ${createTitle.trim() || 'Architecture Specification'}\n\n## Overview\nAdd your system overview and architectural decisions here.`,
      };

      if (createMode === 'template') {
        const tpl =
          DIAGRAM_TEMPLATES.find((t) => t.diagramType === createType) || DIAGRAM_TEMPLATES[0];
        payload = {
          title: createTitle.trim() || tpl.title,
          description: tpl.description,
          diagramType: createType,
          nodes: tpl.nodes,
          edges: tpl.edges,
          drawings: [],
          mermaidCode: tpl.mermaidCode,
          documentation: tpl.documentation,
        };
      } else if (createMode === 'ai') {
        if (!aiPrompt.trim()) {
          throw new Error('Please describe the diagram you want AI to generate.');
        }
        const generated = await apiRequest<{
          title: string;
          description: string;
          diagramType: DiagramType;
          nodes: DiagramProject['nodes'];
          edges: DiagramProject['edges'];
          mermaidCode: string;
          documentation: string;
        }>('/api/ai/generate', {
          method: 'POST',
          body: JSON.stringify({ prompt: aiPrompt.trim(), diagramType: createType }),
        });
        payload = {
          title: createTitle.trim() || generated.title,
          description: generated.description,
          diagramType: generated.diagramType,
          nodes: generated.nodes,
          edges: generated.edges,
          drawings: [],
          mermaidCode: generated.mermaidCode,
          documentation: generated.documentation,
        };
      }

      const res = await apiRequest<{ project: DiagramProject }>('/api/projects', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setProjects((prev) => [res.project, ...prev]);
      setShowCreateModal(false);
      setCreateTitle('');
      setAiPrompt('');
      onOpenProject(res.project);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create project.');
    } finally {
      setCreating(false);
    }
  };

  const handleRenameSubmit = async (projectId: string) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    try {
      const res = await apiRequest<{ project: DiagramProject }>(`/api/projects/${projectId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: trimmed }),
      });
      setProjects((prev) => prev.map((p) => (p.id === projectId ? res.project : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rename failed.');
    } finally {
      setRenamingId(null);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      await apiRequest(`/api/projects/${projectId}`, { method: 'DELETE' });
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiRequest('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: profileName, themePreference: theme }),
      });
      await refreshUser();
      setShowProfileModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profile update failed.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-zinc-50 dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100">
      {/* Left Sidebar (256px) */}
      <aside className="w-64 shrink-0 border-r border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#0D0D10] flex flex-col justify-between p-4">
        <div>
          <button
            type="button"
            onClick={onGoLanding}
            className="font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-white px-2.5 py-1.5 mb-6 block text-left"
          >
            Diagramly AI
          </button>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors mb-6"
          >
            <Plus className="w-4 h-4" />
            <span>New Diagram</span>
          </button>

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                typeFilter === 'all'
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-white'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/60 dark:hover:bg-zinc-900'
              }`}
            >
              <span className="flex items-center gap-2">
                <LayoutGrid className="w-3.5 h-3.5" />
                All Projects
              </span>
              <span className="tabular-nums font-mono text-[11px] text-zinc-500">
                {projects.length}
              </span>
            </button>

            <div className="pt-4 pb-1 px-3 text-[11px] font-medium text-zinc-500">
              Diagram Types
            </div>

            {(Object.keys(DIAGRAM_TYPE_LABELS) as DiagramType[]).map((typeKey) => {
              const count = projects.filter((p) => p.diagramType === typeKey).length;
              return (
                <button
                  key={typeKey}
                  type="button"
                  onClick={() => setTypeFilter(typeKey)}
                  className={`w-full flex items-center justify-between px-3 py-1.5 text-xs rounded-lg transition-colors ${
                    typeFilter === typeKey
                      ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-white font-medium'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/60 dark:hover:bg-zinc-900'
                  }`}
                >
                  <span className="truncate">{DIAGRAM_TYPE_LABELS[typeKey]}</span>
                  <span className="tabular-nums font-mono text-[11px] text-zinc-500">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
          <button
            type="button"
            onClick={onOpenSandbox}
            className="w-full text-left px-3 py-2 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            Open Guest Sandbox
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center justify-between px-3 py-2 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <span>Theme</span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              {theme === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {theme === 'dark' ? 'Dark' : 'Light'}
            </span>
          </button>

          <div className="flex items-center justify-between gap-2 px-2 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                setProfileName(user?.name || '');
                setShowProfileModal(true);
              }}
              className="flex items-center gap-2.5 min-w-0 text-left"
            >
              <div className="w-7 h-7 rounded-md bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <UserIcon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium truncate">{user?.name}</div>
                <div className="text-[11px] text-zinc-500 truncate">{user?.email}</div>
              </div>
            </button>
            <button
              type="button"
              onClick={logout}
              title="Log out"
              className="p-1.5 text-zinc-500 hover:text-rose-500 transition-colors shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 border-b border-zinc-200 dark:border-zinc-800/80 px-8 flex items-center justify-between gap-4">
          <div className="text-sm text-zinc-500 dark:text-zinc-400">
            Workspace / <span className="text-zinc-950 dark:text-white font-medium">
              {typeFilter === 'all' ? 'Recent Projects' : DIAGRAM_TYPE_LABELS[typeFilter]}
            </span>
          </div>

          <div className="relative w-72">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </header>

        <div className="p-8 flex-1 overflow-y-auto">
          {error && (
            <div className="mb-6 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-500 flex items-center justify-between">
              <span>{error}</span>
              <button type="button" onClick={() => setError('')}>
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-44 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-5 animate-pulse"
                />
              ))}
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-12 text-center max-w-lg mx-auto mt-12">
              <FolderOpen className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
              <h2 className="font-display text-lg font-semibold">
                {searchQuery ? 'No matching diagrams' : 'No diagrams in this workspace yet'}
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5 mb-6">
                {searchQuery
                  ? 'Try clearing your search filter or create a new diagram.'
                  : 'Start from an engineering template, a blank canvas, or generate an architecture from a prompt.'}
              </p>
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Create New Diagram</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredProjects.map((project) => (
                <div
                  key={project.id}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-5 flex flex-col justify-between hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      {renamingId === project.id ? (
                        <div className="flex items-center gap-1.5 flex-1">
                          <input
                            autoFocus
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleRenameSubmit(project.id);
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            className="flex-1 px-2 py-1 text-sm font-semibold rounded border border-blue-500 bg-zinc-50 dark:bg-zinc-950 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameSubmit(project.id)}
                            className="p-1 text-emerald-500 hover:bg-emerald-500/10 rounded"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenProject(project)}
                          className="font-display text-base font-semibold text-left text-zinc-950 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors line-clamp-1"
                        >
                          {project.title}
                        </button>
                      )}

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          title="Rename project"
                          onClick={() => {
                            setRenamingId(project.id);
                            setRenameDraft(project.title);
                          }}
                          className="p-1.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white rounded"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === project.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteProject(project.id)}
                              className="px-2 py-1 text-[11px] font-medium rounded bg-rose-600 text-white hover:bg-rose-500"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            title="Delete project"
                            onClick={() => setConfirmDeleteId(project.id)}
                            className="p-1.5 text-zinc-400 hover:text-rose-500 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                      {project.description || 'Interactive diagram and technical documentation.'}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-2">
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums truncate">
                      <span>{DIAGRAM_TYPE_LABELS[project.diagramType]}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{project.nodes.length} nodes</span>
                      <span aria-hidden="true"> · </span>
                      <span>{new Date(project.updatedAt).toLocaleDateString()}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                    >
                      Open Editor
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Create New Diagram Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-lg font-bold">Create New Diagram</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createError && (
              <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Project Title
                </label>
                <input
                  type="text"
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  placeholder="e.g. Payments Microservice Architecture"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Diagram Type
                </label>
                <select
                  value={createType}
                  onChange={(e) => setCreateType(e.target.value as DiagramType)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {(Object.keys(DIAGRAM_TYPE_LABELS) as DiagramType[]).map((key) => (
                    <option key={key} value={key}>
                      {DIAGRAM_TYPE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Starting Point
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCreateMode('template')}
                    className={`py-2 text-xs font-medium rounded-md transition-colors ${
                      createMode === 'template'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Starter Template
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateMode('blank')}
                    className={`py-2 text-xs font-medium rounded-md transition-colors ${
                      createMode === 'blank'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Blank Canvas
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateMode('ai')}
                    className={`py-2 text-xs font-medium rounded-md inline-flex items-center justify-center gap-1 transition-colors ${
                      createMode === 'ai'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    AI Prompt
                  </button>
                </div>
              </div>

              {createMode === 'ai' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Describe your architecture or workflow
                  </label>
                  <textarea
                    rows={3}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Create a food delivery application architecture with a mobile frontend, API backend, user database, restaurant database, and payment gateway."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-60"
                >
                  {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{createMode === 'ai' ? 'Generate & Open' : 'Create Project'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User Profile Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-bold">User Profile</h2>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Email
                </label>
                <input
                  type="text"
                  disabled
                  value={user?.email || ''}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 text-zinc-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
