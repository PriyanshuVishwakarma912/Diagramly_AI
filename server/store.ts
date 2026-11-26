import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { DiagramProject, DiagramType, UserProfile } from '../src/types/diagram.ts';

interface StoredUser extends UserProfile {
  passwordHash: string;
  salt: string;
}

interface StoreData {
  users: StoredUser[];
  projects: DiagramProject[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'diagramly-store.json');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function ensureStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreData = { users: [], projects: [] };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as StoreData;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
    };
  } catch {
    return { users: [], projects: [] };
  }
}

function saveStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { hash: derived, salt: usedSalt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function createSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now(), exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      uid?: string;
      exp?: number;
    };
    if (!decoded.uid || !decoded.exp || Date.now() > decoded.exp) {
      return null;
    }
    return decoded.uid;
  } catch {
    return null;
  }
}

export function sanitizeUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    themePreference: user.themePreference,
    createdAt: user.createdAt,
  };
}

export function findUserByEmail(email: string): StoredUser | undefined {
  const store = ensureStore();
  return store.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
}

export function findUserById(id: string): StoredUser | undefined {
  const store = ensureStore();
  return store.users.find((u) => u.id === id);
}

export function createUser(name: string, email: string, password: string): UserProfile {
  const store = ensureStore();
  const existing = store.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    throw new Error('An account with this email already exists.');
  }
  const { hash, salt } = hashPassword(password);
  const now = new Date().toISOString();
  const user: StoredUser = {
    id: `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
    name: name.trim().slice(0, 80),
    email: email.trim().toLowerCase().slice(0, 120),
    passwordHash: hash,
    salt,
    themePreference: 'dark',
    createdAt: now,
  };
  store.users.push(user);

  // Seed one starter project so a new workspace opens with an editable example
  const starterProject = createStarterProjectForUser(user.id, user.email);
  store.projects.unshift(starterProject);
  saveStore(store);

  return sanitizeUser(user);
}

export function getOrCreateDemoUser(): UserProfile {
  const store = ensureStore();
  const demoEmail = 'demo@diagramly.ai';
  let user = store.users.find((u) => u.email === demoEmail);
  if (!user) {
    const { hash, salt } = hashPassword(crypto.randomBytes(24).toString('hex'));
    const now = new Date().toISOString();
    user = {
      id: 'usr_demo_workspace',
      name: 'Demo Architect',
      email: demoEmail,
      passwordHash: hash,
      salt,
      themePreference: 'dark',
      createdAt: now,
    };
    store.users.push(user);
    store.projects.unshift(createStarterProjectForUser(user.id, user.email));
    saveStore(store);
  }
  return sanitizeUser(user);
}

export function updateUserPreferences(
  userId: string,
  updates: { name?: string; themePreference?: 'dark' | 'light' }
): UserProfile | null {
  const store = ensureStore();
  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  if (updates.name && updates.name.trim()) {
    store.users[idx].name = updates.name.trim().slice(0, 80);
  }
  if (updates.themePreference === 'dark' || updates.themePreference === 'light') {
    store.users[idx].themePreference = updates.themePreference;
  }
  saveStore(store);
  return sanitizeUser(store.users[idx]);
}

export function listProjectsByOwner(ownerId: string): DiagramProject[] {
  const store = ensureStore();
  return store.projects
    .filter(
      (p) =>
        p.ownerId === ownerId ||
        p.collaborators?.some((c) => c.uid === ownerId)
    )
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function getProjectByIdForUser(projectId: string, userId: string): DiagramProject | null {
  const store = ensureStore();
  const project = store.projects.find((p) => p.id === projectId);
  if (!project) return null;
  const hasAccess =
    project.ownerId === userId ||
    project.collaborators?.some((c) => c.uid === userId);
  return hasAccess ? project : null;
}

export function createProjectRecord(
  ownerId: string,
  ownerEmail: string,
  input: {
    title: string;
    description?: string;
    diagramType: DiagramType;
    nodes?: DiagramProject['nodes'];
    edges?: DiagramProject['edges'];
    drawings?: DiagramProject['drawings'];
    mermaidCode?: string;
    documentation?: string;
  }
): DiagramProject {
  const store = ensureStore();
  const now = new Date().toISOString();
  const project: DiagramProject = {
    id: `prj_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
    title: (input.title || 'Untitled Diagram').trim().slice(0, 120),
    description: (input.description || '').trim().slice(0, 500),
    diagramType: input.diagramType || 'software-architecture',
    ownerId,
    shareAccess: 'private',
    collaborators: [
      {
        uid: ownerId,
        email: ownerEmail,
        role: 'owner',
        addedAt: now,
      },
    ],
    nodes: Array.isArray(input.nodes) ? input.nodes : [],
    edges: Array.isArray(input.edges) ? input.edges : [],
    drawings: Array.isArray(input.drawings) ? input.drawings : [],
    mermaidCode: typeof input.mermaidCode === 'string' ? input.mermaidCode : '',
    documentation: typeof input.documentation === 'string' ? input.documentation : '',
    viewport: { x: 0, y: 0, zoom: 1 },
    createdAt: now,
    updatedAt: now,
  };
  store.projects.unshift(project);
  saveStore(store);
  return project;
}

export function updateProjectRecord(
  projectId: string,
  userId: string,
  updates: Partial<
    Pick<
      DiagramProject,
      | 'title'
      | 'description'
      | 'diagramType'
      | 'nodes'
      | 'edges'
      | 'drawings'
      | 'mermaidCode'
      | 'documentation'
      | 'viewport'
      | 'shareAccess'
    >
  >
): DiagramProject | null {
  const store = ensureStore();
  const idx = store.projects.findIndex((p) => p.id === projectId);
  if (idx === -1) return null;
  const existing = store.projects[idx];
  const canEdit =
    existing.ownerId === userId ||
    existing.collaborators?.some((c) => c.uid === userId && c.role !== 'viewer');
  if (!canEdit) return null;

  const updated: DiagramProject = {
    ...existing,
    title: typeof updates.title === 'string' ? updates.title.trim().slice(0, 120) || existing.title : existing.title,
    description: typeof updates.description === 'string' ? updates.description.slice(0, 500) : existing.description,
    diagramType: updates.diagramType ?? existing.diagramType,
    nodes: Array.isArray(updates.nodes) ? updates.nodes : existing.nodes,
    edges: Array.isArray(updates.edges) ? updates.edges : existing.edges,
    drawings: Array.isArray(updates.drawings) ? updates.drawings : existing.drawings || [],
    mermaidCode: typeof updates.mermaidCode === 'string' ? updates.mermaidCode : existing.mermaidCode,
    documentation: typeof updates.documentation === 'string' ? updates.documentation : existing.documentation,
    viewport: updates.viewport ?? existing.viewport,
    shareAccess: updates.shareAccess ?? existing.shareAccess,
    updatedAt: new Date().toISOString(),
  };
  store.projects[idx] = updated;
  saveStore(store);
  return updated;
}

export function deleteProjectRecord(projectId: string, userId: string): boolean {
  const store = ensureStore();
  const idx = store.projects.findIndex((p) => p.id === projectId && p.ownerId === userId);
  if (idx === -1) return false;
  store.projects.splice(idx, 1);
  saveStore(store);
  return true;
}

function createStarterProjectForUser(ownerId: string, ownerEmail: string): DiagramProject {
  const now = new Date().toISOString();
  return {
    id: `prj_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
    title: 'Food Delivery System Architecture',
    description: 'End-to-end event-driven food delivery backend with mobile clients, API gateway, databases, and Stripe payment orchestration.',
    diagramType: 'software-architecture',
    ownerId,
    shareAccess: 'private',
    collaborators: [{ uid: ownerId, email: ownerEmail, role: 'owner', addedAt: now }],
    nodes: [
      {
        id: 'n_mobile',
        type: 'diagramNode',
        position: { x: 40, y: 180 },
        data: { label: 'Mobile App', subtitle: 'React Native · iOS/Android', shape: 'actor', accentColor: 'blue' },
      },
      {
        id: 'n_gateway',
        type: 'diagramNode',
        position: { x: 290, y: 180 },
        data: { label: 'API Gateway', subtitle: 'Auth · Rate Limiting', shape: 'server', accentColor: 'violet' },
      },
      {
        id: 'n_orders',
        type: 'diagramNode',
        position: { x: 560, y: 70 },
        data: { label: 'Order Service', subtitle: 'Node.js / gRPC', shape: 'rectangle', accentColor: 'blue' },
      },
      {
        id: 'n_restaurants',
        type: 'diagramNode',
        position: { x: 560, y: 190 },
        data: { label: 'Restaurant Service', subtitle: 'Menu & Inventory', shape: 'rectangle', accentColor: 'emerald' },
      },
      {
        id: 'n_payments',
        type: 'diagramNode',
        position: { x: 560, y: 310 },
        data: { label: 'Payment Gateway', subtitle: 'Stripe Webhook', shape: 'cloud', accentColor: 'amber' },
      },
      {
        id: 'n_userdb',
        type: 'diagramNode',
        position: { x: 850, y: 70 },
        data: { label: 'User & Order DB', subtitle: 'PostgreSQL Primary', shape: 'cylinder', accentColor: 'cyan' },
      },
      {
        id: 'n_restdb',
        type: 'diagramNode',
        position: { x: 850, y: 200 },
        data: { label: 'Restaurant DB', subtitle: 'MongoDB Catalog', shape: 'cylinder', accentColor: 'emerald' },
      },
    ],
    edges: [
      { id: 'e1', source: 'n_mobile', target: 'n_gateway', label: 'HTTPS / JWT', type: 'smoothstep', animated: false },
      { id: 'e2', source: 'n_gateway', target: 'n_orders', label: 'Route /orders', type: 'smoothstep', animated: false },
      { id: 'e3', source: 'n_gateway', target: 'n_restaurants', label: 'Route /menus', type: 'smoothstep', animated: false },
      { id: 'e4', source: 'n_orders', target: 'n_payments', label: 'Charge Intent', type: 'smoothstep', animated: true },
      { id: 'e5', source: 'n_orders', target: 'n_userdb', label: 'ACID Write', type: 'smoothstep', animated: false },
      { id: 'e6', source: 'n_restaurants', target: 'n_restdb', label: 'Catalog Query', type: 'smoothstep', animated: false },
    ],
    mermaidCode: `flowchart LR
  n_mobile([Mobile App]) -->|HTTPS / JWT| n_gateway[API Gateway]
  n_gateway -->|Route /orders| n_orders[Order Service]
  n_gateway -->|Route /menus| n_restaurants[Restaurant Service]
  n_orders -->|Charge Intent| n_payments((Payment Gateway))
  n_orders -->|ACID Write| n_userdb[(User & Order DB)]
  n_restaurants -->|Catalog Query| n_restdb[(Restaurant DB)]`,
    documentation: `# Food Delivery System Architecture

## Overview
This architecture powers real-time food ordering, restaurant catalog discovery, and transactional payment settlement for mobile clients.

## Core Components
- **Mobile App**: Consumer iOS and Android client communicating over HTTPS with JWT bearer authentication.
- **API Gateway**: Central ingress handling TLS termination, token verification, and per-tenant rate limiting.
- **Order Service**: Manages cart checkout, order state machine, and idempotent payment orchestration.
- **Restaurant Service**: Serves geo-indexed menus, pricing, and live kitchen availability.
- **User & Order DB**: Relational PostgreSQL store guaranteeing ACID guarantees for orders and receipts.
- **Restaurant DB**: Document store optimized for nested menu modifiers and search indexing.

## Architecture Decisions
- **ADR-001 — Separate Order and Catalog Stores**: Order state requires strict relational ACID transactions, whereas restaurant menus evolve rapidly with nested modifiers.`,
    viewport: { x: 0, y: 0, zoom: 1 },
    createdAt: now,
    updatedAt: now,
  };
}
