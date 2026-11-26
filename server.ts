import dotenv from 'dotenv';
dotenv.config();

import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { AiServiceError, generateDiagramFromPrompt, runAiAssistant } from './server/ai.ts';
import {
  createProjectRecord,
  createSessionToken,
  createUser,
  deleteProjectRecord,
  findUserByEmail,
  findUserById,
  getOrCreateDemoUser,
  getProjectByIdForUser,
  listProjectsByOwner,
  sanitizeUser,
  updateProjectRecord,
  updateUserPreferences,
  verifyPassword,
  verifySessionToken,
} from './server/store.ts';
import type { AiAssistAction, DiagramType } from './src/types/diagram.ts';

const PORT = Number(process.env.PORT) || 3000;
const COOKIE_NAME = 'diagramly_session';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function getAuthToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[COOKIE_NAME];
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${7 * 24 * 60 * 60}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [`${COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

interface AuthedRequest extends Request {
  userId?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = getAuthToken(req);
  const userId = verifySessionToken(token);
  if (!userId) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const user = findUserById(userId);
  if (!user) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  req.userId = userId;
  next();
}

function csrfCheck(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
  const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;

  if (hasCustomHeader || hasBearer) {
    next();
    return;
  }
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }
  res.status(403).json({ error: 'Cross-site request validation failed.' });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'diagramly-ai' });
  });

  // Auth routes
  app.get('/api/auth/me', (req, res) => {
    const token = getAuthToken(req);
    const userId = verifySessionToken(token);
    if (!userId) {
      res.json({ user: null });
      return;
    }
    const user = findUserById(userId);
    res.json({ user: user ? sanitizeUser(user) : null });
  });

  app.post('/api/auth/signup', csrfCheck, (req, res) => {
    try {
      const { name, email, password } = req.body as {
        name?: string;
        email?: string;
        password?: string;
      };
      if (!name || typeof name !== 'string' || name.trim().length < 2) {
        res.status(400).json({ error: 'Please provide your full name (at least 2 characters).' });
        return;
      }
      if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (!password || typeof password !== 'string' || password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters long.' });
        return;
      }
      const user = createUser(name, email, password);
      const token = createSessionToken(user.id);
      setSessionCookie(req, res, token);
      res.status(201).json({ user, token });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create account.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/auth/login', csrfCheck, (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const user = findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash, user.salt)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = createSessionToken(user.id);
    setSessionCookie(req, res, token);
    res.json({ user: sanitizeUser(user), token });
  });

  app.post('/api/auth/demo-account', csrfCheck, (req, res) => {
    const user = getOrCreateDemoUser();
    const token = createSessionToken(user.id);
    setSessionCookie(req, res, token);
    res.json({ user, token });
  });

  app.post('/api/auth/logout', csrfCheck, (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.patch('/api/auth/profile', csrfCheck, requireAuth, (req: AuthedRequest, res) => {
    const { name, themePreference } = req.body as {
      name?: string;
      themePreference?: 'dark' | 'light';
    };
    const updated = updateUserPreferences(req.userId!, { name, themePreference });
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: updated });
  });

  // Project routes (protected)
  app.get('/api/projects', requireAuth, (req: AuthedRequest, res) => {
    const projects = listProjectsByOwner(req.userId!);
    res.json({ projects });
  });

  app.get('/api/projects/:id', requireAuth, (req: AuthedRequest, res) => {
    const project = getProjectByIdForUser(req.params.id, req.userId!);
    if (!project) {
      res.status(404).json({ error: 'Project not found or access denied.' });
      return;
    }
    res.json({ project });
  });

  app.post('/api/projects', csrfCheck, requireAuth, (req: AuthedRequest, res) => {
    const user = findUserById(req.userId!);
    if (!user) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    const body = req.body as {
      title?: string;
      description?: string;
      diagramType?: DiagramType;
      nodes?: unknown[];
      edges?: unknown[];
      drawings?: unknown[];
      mermaidCode?: string;
      documentation?: string;
    };
    const project = createProjectRecord(user.id, user.email, {
      title: body.title || 'Untitled Diagram',
      description: body.description,
      diagramType: body.diagramType || 'software-architecture',
      nodes: body.nodes as never,
      edges: body.edges as never,
      drawings: body.drawings as never,
      mermaidCode: body.mermaidCode,
      documentation: body.documentation,
    });
    res.status(201).json({ project });
  });

  app.patch('/api/projects/:id', csrfCheck, requireAuth, (req: AuthedRequest, res) => {
    const updated = updateProjectRecord(req.params.id, req.userId!, req.body);
    if (!updated) {
      res.status(404).json({ error: 'Project not found or access denied.' });
      return;
    }
    res.json({ project: updated });
  });

  app.delete('/api/projects/:id', csrfCheck, requireAuth, (req: AuthedRequest, res) => {
    const deleted = deleteProjectRecord(req.params.id, req.userId!);
    if (!deleted) {
      res.status(404).json({ error: 'Project not found or access denied.' });
      return;
    }
    res.json({ ok: true });
  });

  // AI routes (available to both authenticated users & guest sandbox)
  app.post('/api/ai/generate', csrfCheck, async (req, res) => {
    try {
      const { prompt, diagramType } = req.body as {
        prompt?: string;
        diagramType?: DiagramType;
      };
      if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 4) {
        res.status(400).json({ error: 'Please enter a descriptive diagram prompt.' });
        return;
      }
      const generated = await generateDiagramFromPrompt(prompt.trim().slice(0, 2000), diagramType);
      res.json(generated);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate diagram.';
      const status = err instanceof AiServiceError ? err.statusCode : msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/ai/assist', csrfCheck, async (req, res) => {
    try {
      const { action, prompt, diagramType, nodes, edges, documentation } = req.body as {
        action?: AiAssistAction;
        prompt?: string;
        diagramType?: DiagramType;
        nodes?: never[];
        edges?: never[];
        documentation?: string;
      };
      if (!action) {
        res.status(400).json({ error: 'Assistant action is required.' });
        return;
      }
      const result = await runAiAssistant({
        action,
        prompt: prompt?.slice(0, 2000),
        diagramType: diagramType || 'software-architecture',
        nodes: Array.isArray(nodes) ? nodes : [],
        edges: Array.isArray(edges) ? edges : [],
        documentation: typeof documentation === 'string' ? documentation : '',
      });
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI assistant request failed.';
      const status = err instanceof AiServiceError ? err.statusCode : msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  // Mount Vite middleware in dev, or serve static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Diagramly AI server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
