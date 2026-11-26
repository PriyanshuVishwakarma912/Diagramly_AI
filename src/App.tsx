/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState } from 'react';
import { AuthPage } from './components/AuthPage';
import { DashboardPage } from './components/DashboardPage';
import { EditorWorkspace } from './components/EditorWorkspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { DIAGRAM_TEMPLATES } from './data/templates';
import type { DiagramProject } from './types/diagram';
import { apiRequest } from './utils/api';

type ViewRoute = 'landing' | 'auth' | 'dashboard' | 'editor';

function buildSandboxProject(templateId?: string): DiagramProject {
  if (!templateId) {
    const saved = localStorage.getItem('diagramly_guest_sandbox');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as DiagramProject;
        return {
          ...parsed,
          drawings: Array.isArray(parsed.drawings) ? parsed.drawings : [],
        };
      } catch {
        // fallback to default template
      }
    }
  }
  const tpl =
    DIAGRAM_TEMPLATES.find((t) => t.id === templateId) || DIAGRAM_TEMPLATES[0];
  const now = new Date().toISOString();
  return {
    id: 'guest_sandbox',
    title: tpl.title,
    description: tpl.description,
    diagramType: tpl.diagramType,
    ownerId: 'guest',
    shareAccess: 'private',
    collaborators: [],
    nodes: tpl.nodes,
    edges: tpl.edges,
    drawings: [],
    mermaidCode: tpl.mermaidCode,
    documentation: tpl.documentation,
    createdAt: now,
    updatedAt: now,
  };
}

function AppRouter() {
  const { user, loading } = useAuth();
  const [route, setRoute] = useState<ViewRoute>('landing');
  const [activeProject, setActiveProject] = useState<DiagramProject | null>(null);
  const [isSandbox, setIsSandbox] = useState(false);
  const [pendingSandboxToSave, setPendingSandboxToSave] = useState<DiagramProject | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-[#09090B] text-zinc-500 text-sm">
        Loading Diagramly AI...
      </div>
    );
  }

  // Protected route guard for dashboard and persisted project editor
  if (route === 'dashboard' && !user) {
    return (
      <AuthPage
        onSuccess={() => setRoute('dashboard')}
        onBackLanding={() => setRoute('landing')}
        onTrySandbox={() => {
          setIsSandbox(true);
          setActiveProject(buildSandboxProject());
          setRoute('editor');
        }}
      />
    );
  }

  if (route === 'editor' && !isSandbox && !user) {
    return (
      <AuthPage
        onSuccess={() => setRoute('dashboard')}
        onBackLanding={() => setRoute('landing')}
        onTrySandbox={() => {
          setIsSandbox(true);
          setActiveProject(buildSandboxProject());
          setRoute('editor');
        }}
      />
    );
  }

  if (route === 'auth') {
    return (
      <AuthPage
        onSuccess={async () => {
          if (pendingSandboxToSave) {
            try {
              const res = await apiRequest<{ project: DiagramProject }>('/api/projects', {
                method: 'POST',
                body: JSON.stringify({
                  title: pendingSandboxToSave.title,
                  description: pendingSandboxToSave.description,
                  diagramType: pendingSandboxToSave.diagramType,
                  nodes: pendingSandboxToSave.nodes,
                  edges: pendingSandboxToSave.edges,
                  drawings: pendingSandboxToSave.drawings || [],
                  mermaidCode: pendingSandboxToSave.mermaidCode,
                  documentation: pendingSandboxToSave.documentation,
                }),
              });
              setPendingSandboxToSave(null);
              setIsSandbox(false);
              setActiveProject(res.project);
              setRoute('editor');
              return;
            } catch {
              setPendingSandboxToSave(null);
            }
          }
          setRoute('dashboard');
        }}
        onBackLanding={() => setRoute('landing')}
        onTrySandbox={() => {
          setIsSandbox(true);
          setActiveProject(buildSandboxProject());
          setRoute('editor');
        }}
      />
    );
  }

  if (route === 'dashboard' && user) {
    return (
      <DashboardPage
        onOpenProject={(project) => {
          setIsSandbox(false);
          setActiveProject(project);
          setRoute('editor');
        }}
        onOpenSandbox={() => {
          setIsSandbox(true);
          setActiveProject(buildSandboxProject());
          setRoute('editor');
        }}
        onGoLanding={() => setRoute('landing')}
      />
    );
  }

  if (route === 'editor' && activeProject) {
    return (
      <EditorWorkspace
        key={activeProject.id + (isSandbox ? '_sandbox' : '')}
        initialProject={activeProject}
        isGuestSandbox={isSandbox}
        onBack={() => setRoute(isSandbox ? (user ? 'dashboard' : 'landing') : 'dashboard')}
        onRequestAuthToSave={(draft) => {
          setPendingSandboxToSave(draft);
          setRoute('auth');
        }}
      />
    );
  }

  return (
    <LandingPage
      onGetStarted={() => setRoute(user ? 'dashboard' : 'auth')}
      onGoDashboard={() => setRoute('dashboard')}
      onTryDemo={(templateId) => {
        setIsSandbox(true);
        setActiveProject(buildSandboxProject(templateId));
        setRoute('editor');
      }}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
