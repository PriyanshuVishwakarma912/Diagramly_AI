import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AccentColor,
  AiAssistAction,
  AiAssistResponse,
  DiagramType,
  EdgeStyleType,
  NodeShape,
  SerializedEdge,
  SerializedNode,
} from '../src/types/diagram.ts';

const VALID_SHAPES = new Set<NodeShape>([
  'rectangle',
  'rounded',
  'diamond',
  'cylinder',
  'cloud',
  'circle',
  'actor',
  'group',
  'server',
  'erd',
]);

const VALID_COLORS = new Set<AccentColor>([
  'blue',
  'emerald',
  'amber',
  'rose',
  'violet',
  'cyan',
  'slate',
]);

const VALID_DIAGRAM_TYPES = new Set<DiagramType>([
  'flowchart',
  'software-architecture',
  'cloud-architecture',
  'erd',
  'sequence',
  'network',
  'process',
]);

const VALID_EDGE_TYPES = new Set<EdgeStyleType>(['smoothstep', 'default', 'step', 'straight']);

export class AiServiceError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AiServiceError(
      'GEMINI_API_KEY is not configured. Add a valid key in Settings > Secrets.',
      503
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractErrorDetails(err: unknown): { code: number; statusText: string; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  let code = 500;
  let statusText = '';
  let message = raw;

  try {
    const parsed = JSON.parse(raw) as {
      error?: { code?: number; message?: string; status?: string };
    };
    if (parsed?.error) {
      if (typeof parsed.error.code === 'number') code = parsed.error.code;
      if (parsed.error.status) statusText = parsed.error.status;
      if (parsed.error.message) message = parsed.error.message;
    }
  } catch {
    if (raw.includes('503') || raw.includes('UNAVAILABLE')) code = 503;
    else if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) code = 429;
    else if (raw.includes('403') || raw.includes('PERMISSION_DENIED')) code = 403;
    else if (raw.includes('400') || raw.includes('API_KEY_INVALID')) code = 400;
    else if (raw.includes('404') || raw.includes('NOT_FOUND')) code = 404;
  }

  return { code, statusText, message };
}

function isRetryableDemandError(err: unknown): boolean {
  const { code, statusText, message } = extractErrorDetails(err);
  const lower = `${statusText} ${message}`.toLowerCase();
  return (
    code === 503 ||
    code === 504 ||
    code === 500 ||
    code === 429 ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('try again later') ||
    lower.includes('fetch failed') ||
    lower.includes('econnreset')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetryAndFallback(
  ai: GoogleGenAI,
  params: {
    contents: string;
    config: Parameters<GoogleGenAI['models']['generateContent']>[0]['config'];
  }
) {
  const models = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
  let lastError: unknown;

  for (const model of models) {
    const delays = [600, 1400];
    const effectiveConfig =
      model === 'gemini-4-hydrogen'
        ? { ...params.config, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
        : params.config;

    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        return await ai.models.generateContent({
          model,
          contents: params.contents,
          config: effectiveConfig,
        });
      } catch (err) {
        lastError = err;
        const { code } = extractErrorDetails(err);
        // If model is unavailable or not found, retry with backoff then fall back to next model
        if (attempt < delays.length && isRetryableDemandError(err)) {
          await sleep(delays[attempt]);
          continue;
        }
        if (isRetryableDemandError(err) || code === 404) {
          break; // try fallback model
        }
        // Non-retryable auth/validation error -> fail immediately with clean message
        break;
      }
    }
    const { code } = extractErrorDetails(lastError);
    if (!isRetryableDemandError(lastError) && code !== 404) {
      break;
    }
  }

  const { code, message } = extractErrorDetails(lastError);
  if (code === 503 || message.toLowerCase().includes('high demand')) {
    throw new AiServiceError(
      'AI models are currently experiencing a temporary demand spike. Please try again in a few seconds.',
      503
    );
  }
  if (code === 429) {
    throw new AiServiceError(
      'Gemini API rate limit reached. Please wait a moment or check your API quota in Settings > Secrets.',
      429
    );
  }
  if (code === 403 || code === 400) {
    throw new AiServiceError(
      `Gemini API rejected the request: ${message}. Check your GEMINI_API_KEY in Settings > Secrets.`,
      code
    );
  }
  throw new AiServiceError(message || 'AI request failed.', code);
}

interface RawNodeInput {
  id?: string;
  label?: string;
  subtitle?: string;
  shape?: string;
  accentColor?: string;
  x?: number;
  y?: number;
  fields?: Array<{ name?: string; type?: string; key?: string }>;
}

interface RawEdgeInput {
  id?: string;
  source?: string;
  target?: string;
  label?: string;
  edgeType?: string;
  animated?: boolean;
}

export function sanitizeNodesAndEdges(
  rawNodes: RawNodeInput[] = [],
  rawEdges: RawEdgeInput[] = []
): { nodes: SerializedNode[]; edges: SerializedEdge[] } {
  const usedIds = new Set<string>();
  const idMap = new Map<string, string>();

  const nodes: SerializedNode[] = rawNodes.slice(0, 40).map((raw, idx) => {
    const baseId = (raw.id || `node_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_');
    let finalId = baseId || `node_${idx + 1}`;
    while (usedIds.has(finalId)) {
      finalId = `${baseId}_${idx}`;
    }
    usedIds.add(finalId);
    if (raw.id) idMap.set(raw.id, finalId);

    const shape: NodeShape = VALID_SHAPES.has(raw.shape as NodeShape)
      ? (raw.shape as NodeShape)
      : 'rectangle';

    const accentColor: AccentColor = VALID_COLORS.has(raw.accentColor as AccentColor)
      ? (raw.accentColor as AccentColor)
      : 'blue';

    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const x = typeof raw.x === 'number' && Number.isFinite(raw.x) ? raw.x : 60 + col * 260;
    const y = typeof raw.y === 'number' && Number.isFinite(raw.y) ? raw.y : 60 + row * 150;

    const fields = Array.isArray(raw.fields)
      ? raw.fields.slice(0, 12).map((f) => ({
          name: String(f.name || 'column').slice(0, 40),
          type: String(f.type || 'string').slice(0, 30),
          key: f.key === 'PK' || f.key === 'FK' ? (f.key as 'PK' | 'FK') : ('' as const),
        }))
      : undefined;

    return {
      id: finalId,
      type: 'diagramNode',
      position: { x, y },
      data: {
        label: String(raw.label || `Component ${idx + 1}`).slice(0, 80),
        subtitle: raw.subtitle ? String(raw.subtitle).slice(0, 100) : undefined,
        shape,
        accentColor,
        fields: fields && fields.length > 0 ? fields : undefined,
      },
    };
  });

  // De-overlap pass so nodes never stack directly on top of one another
  for (let i = 0; i < nodes.length; i++) {
    for (let j = 0; j < i; j++) {
      const dx = Math.abs(nodes[i].position.x - nodes[j].position.x);
      const dy = Math.abs(nodes[i].position.y - nodes[j].position.y);
      if (dx < 160 && dy < 90) {
        nodes[i].position.x += 220;
        if (nodes[i].position.x > 1100) {
          nodes[i].position.x = 60 + (i % 4) * 260;
          nodes[i].position.y += 140;
        }
      }
    }
  }

  const nodeIdSet = new Set(nodes.map((n) => n.id));
  const edges: SerializedEdge[] = [];
  const usedEdgeIds = new Set<string>();

  rawEdges.slice(0, 80).forEach((raw, idx) => {
    const mappedSource = raw.source ? idMap.get(raw.source) || raw.source : '';
    const mappedTarget = raw.target ? idMap.get(raw.target) || raw.target : '';
    if (!nodeIdSet.has(mappedSource) || !nodeIdSet.has(mappedTarget)) return;
    if (mappedSource === mappedTarget) return;

    let edgeId = (raw.id || `edge_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_');
    while (usedEdgeIds.has(edgeId)) {
      edgeId = `edge_${idx + 1}_${usedEdgeIds.size}`;
    }
    usedEdgeIds.add(edgeId);

    const edgeType: EdgeStyleType = VALID_EDGE_TYPES.has(raw.edgeType as EdgeStyleType)
      ? (raw.edgeType as EdgeStyleType)
      : 'smoothstep';

    edges.push({
      id: edgeId,
      source: mappedSource,
      target: mappedTarget,
      label: raw.label ? String(raw.label).slice(0, 60) : undefined,
      type: edgeType,
      animated: Boolean(raw.animated),
    });
  });

  return { nodes, edges };
}

export async function generateDiagramFromPrompt(
  prompt: string,
  preferredType?: DiagramType
): Promise<{
  title: string;
  description: string;
  diagramType: DiagramType;
  nodes: SerializedNode[];
  edges: SerializedEdge[];
  mermaidCode: string;
  documentation: string;
}> {
  const ai = getAiClient();

  const systemInstruction = `You are Diagramly AI, a principal software and systems architect.
Convert the user's natural language prompt into a clean, well-spaced, editable diagram specification.
Rules:
1. Choose the most accurate diagramType from: flowchart, software-architecture, cloud-architecture, erd, sequence, network, process.
2. Position nodes cleanly on a 2D canvas (x between 40 and 1050, y between 40 and 650) with at least 240px horizontal spacing and 150px vertical spacing so nothing overlaps. Arrange flow left-to-right or top-to-bottom logically.
3. Use appropriate shapes:
   - actor (users, mobile apps, browsers)
   - server (API gateways, load balancers, web servers)
   - rectangle (microservices, modules, components)
   - rounded (workflow steps, actions)
   - diamond (decisions, branches)
   - cylinder (databases, caches, object storage)
   - cloud (external APIs, third-party SaaS, CDN)
   - circle (events, triggers, start/end)
   - erd (database tables with fields array)
4. For erd diagrams, populate 'fields' on each node with name, type, and key ('PK', 'FK', or '').
5. Provide valid Mermaid syntax matching the diagram in 'mermaidCode' (e.g. flowchart LR, erDiagram, or sequenceDiagram).
6. Provide concise, crisp markdown technical documentation in 'documentation' covering Overview, Components, Data Flow, and Key Decisions.`;

  const userContent = preferredType
    ? `Diagram Type Preference: ${preferredType}\nPrompt: ${prompt}`
    : `Prompt: ${prompt}`;

  const response = await generateWithRetryAndFallback(ai, {
    contents: userContent,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          diagramType: { type: Type.STRING },
          nodes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                label: { type: Type.STRING },
                subtitle: { type: Type.STRING },
                shape: { type: Type.STRING },
                accentColor: { type: Type.STRING },
                x: { type: Type.NUMBER },
                y: { type: Type.NUMBER },
                fields: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      type: { type: Type.STRING },
                      key: { type: Type.STRING },
                    },
                    required: ['name', 'type'],
                  },
                },
              },
              required: ['id', 'label', 'shape', 'x', 'y'],
            },
          },
          edges: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                source: { type: Type.STRING },
                target: { type: Type.STRING },
                label: { type: Type.STRING },
                edgeType: { type: Type.STRING },
                animated: { type: Type.BOOLEAN },
              },
              required: ['id', 'source', 'target'],
            },
          },
          mermaidCode: { type: Type.STRING },
          documentation: { type: Type.STRING },
        },
        required: ['title', 'description', 'diagramType', 'nodes', 'edges', 'mermaidCode', 'documentation'],
      },
    },
  });

  const rawGenText = (response.text ?? '{}')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const parsed = JSON.parse(rawGenText) as {
    title?: string;
    description?: string;
    diagramType?: string;
    nodes?: RawNodeInput[];
    edges?: RawEdgeInput[];
    mermaidCode?: string;
    documentation?: string;
  };

  const diagramType: DiagramType = VALID_DIAGRAM_TYPES.has(parsed.diagramType as DiagramType)
    ? (parsed.diagramType as DiagramType)
    : preferredType || 'software-architecture';

  const { nodes, edges } = sanitizeNodesAndEdges(parsed.nodes, parsed.edges);

  if (nodes.length === 0) {
    throw new Error('AI returned an empty diagram. Please try a more descriptive prompt.');
  }

  return {
    title: String(parsed.title || 'Generated Architecture').slice(0, 120),
    description: String(parsed.description || prompt).slice(0, 400),
    diagramType,
    nodes,
    edges,
    mermaidCode: String(parsed.mermaidCode || ''),
    documentation: String(parsed.documentation || ''),
  };
}

export async function runAiAssistant(params: {
  action: AiAssistAction;
  prompt?: string;
  diagramType: DiagramType;
  nodes: SerializedNode[];
  edges: SerializedEdge[];
  documentation: string;
}): Promise<AiAssistResponse> {
  const ai = getAiClient();

  const currentDiagramSummary = JSON.stringify({
    diagramType: params.diagramType,
    nodes: params.nodes.map((n) => ({
      id: n.id,
      label: n.data.label,
      subtitle: n.data.subtitle,
      shape: n.data.shape,
      accentColor: n.data.accentColor,
      x: Math.round(n.position.x),
      y: Math.round(n.position.y),
      fields: n.data.fields,
    })),
    edges: params.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: e.label,
      edgeType: e.type,
      animated: e.animated,
    })),
  });

  const actionDirectives: Record<AiAssistAction, string> = {
    explain:
      'Explain this diagram clearly: describe its purpose, core components, data flow, and architectural strengths. Do not modify nodes or edges unless helpful; focus on clear markdown explanation in message.',
    'add-component':
      'Add the requested component(s) (or a sensible complementary component like a Redis Cache, Message Queue, or Monitoring stack if unspecified) to the existing diagram. Return the COMPLETE updated nodes and edges arrays preserving existing node IDs and positions, placing new nodes cleanly without overlaps, plus a concise summary in message.',
    improve:
      'Critique this architecture for bottlenecks, single points of failure, security, and scalability, AND return an improved COMPLETE nodes and edges arrays with reliability/observability enhancements applied cleanly alongside your recommendations in message.',
    'missing-connections':
      'Analyze disconnected components or missing error/auth/telemetry/data paths in this diagram. Return the COMPLETE nodes and edges arrays with the missing connections added, and list each added connection and rationale in message.',
    'convert-flowchart':
      'Convert this diagram into a clear step-by-step execution Flowchart using rounded steps, diamond decision gates, and circle start/end nodes. Return the COMPLETE converted nodes and edges arrays plus mermaidCode.',
    'generate-docs':
      'Generate comprehensive, publication-ready technical documentation in markdown (Overview, Component Inventory, Data & Control Flow, Security & Reliability, Architecture Decision Records) in the documentation field, plus a brief confirmation in message.',
    custom:
      'Answer the user prompt thoughtfully in the context of the current diagram. If the user asks to modify, add, or refactor the diagram, return the COMPLETE updated nodes and edges arrays; otherwise leave updatedNodes/updatedEdges empty.',
  };

  const systemInstruction = `You are the Diagramly AI Architecture Assistant.
Task mode: ${params.action}
Directive: ${actionDirectives[params.action]}

Whenever returning updatedNodes or updatedEdges, include ALL nodes and edges needed for the full canvas (both preserved and new/modified) using valid shapes (rectangle, rounded, diamond, cylinder, cloud, circle, actor, group, server, erd) and accentColors (blue, emerald, amber, rose, violet, cyan, slate). Ensure coordinates have >= 220px x-spacing / 140px y-spacing so nodes never overlap.`;

  const userPayload = `User Request: ${params.prompt || params.action}

Current Diagram JSON:
${currentDiagramSummary}

Current Documentation:
${params.documentation || '(Empty)'}`;

  const response = await generateWithRetryAndFallback(ai, {
    contents: userPayload,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          message: { type: Type.STRING },
          shouldUpdateCanvas: { type: Type.BOOLEAN },
          nodes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                label: { type: Type.STRING },
                subtitle: { type: Type.STRING },
                shape: { type: Type.STRING },
                accentColor: { type: Type.STRING },
                x: { type: Type.NUMBER },
                y: { type: Type.NUMBER },
              },
              required: ['id', 'label', 'shape', 'x', 'y'],
            },
          },
          edges: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                source: { type: Type.STRING },
                target: { type: Type.STRING },
                label: { type: Type.STRING },
                edgeType: { type: Type.STRING },
                animated: { type: Type.BOOLEAN },
              },
              required: ['id', 'source', 'target'],
            },
          },
          mermaidCode: { type: Type.STRING },
          documentation: { type: Type.STRING },
        },
        required: ['message', 'shouldUpdateCanvas'],
      },
    },
  });

  const rawAssistText = (response.text ?? '{}')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const parsed = JSON.parse(rawAssistText) as {
    message?: string;
    shouldUpdateCanvas?: boolean;
    nodes?: RawNodeInput[];
    edges?: RawEdgeInput[];
    mermaidCode?: string;
    documentation?: string;
  };

  let updatedNodes: SerializedNode[] | undefined;
  let updatedEdges: SerializedEdge[] | undefined;

  if (parsed.shouldUpdateCanvas && Array.isArray(parsed.nodes) && parsed.nodes.length > 0) {
    const sanitized = sanitizeNodesAndEdges(parsed.nodes, parsed.edges || []);
    updatedNodes = sanitized.nodes;
    updatedEdges = sanitized.edges;
  }

  return {
    action: params.action,
    message: String(parsed.message || 'Analysis complete.'),
    updatedNodes,
    updatedEdges,
    mermaidCode: parsed.mermaidCode ? String(parsed.mermaidCode) : undefined,
    documentation: parsed.documentation ? String(parsed.documentation) : undefined,
  };
}
