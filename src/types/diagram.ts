export type DiagramType =
  | 'flowchart'
  | 'software-architecture'
  | 'cloud-architecture'
  | 'erd'
  | 'sequence'
  | 'network'
  | 'process';

export type NodeShape =
  | 'rectangle'
  | 'rounded'
  | 'diamond'
  | 'cylinder'
  | 'cloud'
  | 'circle'
  | 'actor'
  | 'group'
  | 'server'
  | 'erd'
  | 'sticky'
  | 'text';

export interface FreehandStroke {
  id: string;
  points: Array<{ x: number; y: number }>;
  color: string;
  width: number;
}

export type AccentColor =
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet'
  | 'cyan'
  | 'slate';

export type EdgeStyleType = 'smoothstep' | 'default' | 'step' | 'straight';

export interface ErdField {
  name: string;
  type: string;
  key?: 'PK' | 'FK' | '';
}

export interface DiagramNodeData extends Record<string, unknown> {
  label: string;
  subtitle?: string;
  shape: NodeShape;
  accentColor?: AccentColor;
  fields?: ErdField[];
  notes?: string;
}

export interface SerializedNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: DiagramNodeData;
  width?: number;
  height?: number;
  zIndex?: number;
}

export interface SerializedEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  label?: string;
  type?: EdgeStyleType;
  animated?: boolean;
}

export interface CollaboratorRecord {
  uid: string;
  email: string;
  role: 'owner' | 'editor' | 'viewer';
  addedAt: string;
}

export interface DiagramProject {
  id: string;
  title: string;
  description: string;
  diagramType: DiagramType;
  ownerId: string;
  shareAccess: 'private' | 'team';
  collaborators: CollaboratorRecord[];
  nodes: SerializedNode[];
  edges: SerializedEdge[];
  drawings?: FreehandStroke[];
  mermaidCode: string;
  documentation: string;
  viewport?: { x: number; y: number; zoom: number };
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  themePreference: 'dark' | 'light';
  createdAt: string;
}

export type AiAssistAction =
  | 'explain'
  | 'add-component'
  | 'improve'
  | 'missing-connections'
  | 'convert-flowchart'
  | 'generate-docs'
  | 'custom';

export interface AiAssistResponse {
  action: AiAssistAction;
  message: string;
  updatedNodes?: SerializedNode[];
  updatedEdges?: SerializedEdge[];
  mermaidCode?: string;
  documentation?: string;
}

export const DIAGRAM_TYPE_LABELS: Record<DiagramType, string> = {
  'flowchart': 'Flowchart',
  'software-architecture': 'Software Architecture',
  'cloud-architecture': 'Cloud Architecture',
  'erd': 'Entity Relationship (ERD)',
  'sequence': 'Sequence Diagram',
  'network': 'Network Diagram',
  'process': 'Process Diagram',
};
