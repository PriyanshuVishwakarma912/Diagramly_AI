import type {
  DiagramType,
  ErdField,
  NodeShape,
  SerializedEdge,
  SerializedNode,
} from '../types/diagram';

function safeMermaidId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_]/g, '_');
}

function escapeMermaidLabel(label: string): string {
  return label.replace(/"/g, "'").replace(/[\[\]{}()<>|]/g, ' ').trim();
}

export function diagramToMermaid(
  nodes: SerializedNode[],
  edges: SerializedEdge[],
  diagramType: DiagramType
): string {
  if (nodes.length === 0) {
    return 'flowchart LR\n  A[Start] --> B[Next Step]';
  }

  if (diagramType === 'erd') {
    const lines: string[] = ['erDiagram'];
    const nodeMap = new Map(nodes.map((n) => [n.id, safeMermaidId(n.data.label || n.id)]));
    for (const edge of edges) {
      const src = nodeMap.get(edge.source);
      const tgt = nodeMap.get(edge.target);
      if (src && tgt) {
        const relLabel = escapeMermaidLabel(edge.label || 'relates_to') || 'relates_to';
        lines.push(`  ${src} ||--o{ ${tgt} : "${relLabel}"`);
      }
    }
    for (const node of nodes) {
      const name = safeMermaidId(node.data.label || node.id);
      const fields = node.data.fields;
      if (fields && fields.length > 0) {
        lines.push(`  ${name} {`);
        for (const f of fields) {
          const typeToken = safeMermaidId(f.type || 'string');
          const fieldToken = safeMermaidId(f.name || 'col');
          const keySuffix = f.key ? ` ${f.key}` : '';
          lines.push(`    ${typeToken} ${fieldToken}${keySuffix}`);
        }
        lines.push('  }');
      } else {
        lines.push(`  ${name} {`);
        lines.push('    uuid id PK');
        lines.push('  }');
      }
    }
    return lines.join('\n');
  }

  if (diagramType === 'sequence') {
    const lines: string[] = ['sequenceDiagram', '  autonumber'];
    const aliasMap = new Map<string, string>();
    for (const node of nodes) {
      const alias = safeMermaidId(node.id);
      aliasMap.set(node.id, alias);
      const label = escapeMermaidLabel(node.data.label || node.id);
      lines.push(`  participant ${alias} as ${label}`);
    }
    for (const edge of edges) {
      const src = aliasMap.get(edge.source);
      const tgt = aliasMap.get(edge.target);
      if (src && tgt) {
        const arrow = edge.animated ? '-->>' : '->>';
        const label = escapeMermaidLabel(edge.label || 'request');
        lines.push(`  ${src}${arrow}${tgt}: ${label}`);
      }
    }
    return lines.join('\n');
  }

  // Default: Flowchart / Architecture / Cloud / Network / Process
  const lines: string[] = ['flowchart LR'];
  for (const node of nodes) {
    const id = safeMermaidId(node.id);
    const label = escapeMermaidLabel(node.data.label || id);
    const shape = node.data.shape;
    let decl = `${id}[${label}]`;
    if (shape === 'rounded') decl = `${id}(${label})`;
    else if (shape === 'diamond') decl = `${id}{${label}}`;
    else if (shape === 'cylinder') decl = `${id}[(${label})]`;
    else if (shape === 'circle' || shape === 'cloud') decl = `${id}((${label}))`;
    else if (shape === 'actor') decl = `${id}([${label}])`;
    lines.push(`  ${decl}`);
  }

  for (const edge of edges) {
    const src = safeMermaidId(edge.source);
    const tgt = safeMermaidId(edge.target);
    const arrow = edge.animated ? '-.->' : '-->';
    if (edge.label && edge.label.trim()) {
      lines.push(`  ${src} ${arrow}|${escapeMermaidLabel(edge.label)}| ${tgt}`);
    } else {
      lines.push(`  ${src} ${arrow} ${tgt}`);
    }
  }

  return lines.join('\n');
}

function parseNodeToken(token: string): { id: string; label: string; shape: NodeShape } {
  const trimmed = token.trim();
  const patterns: Array<{ regex: RegExp; shape: NodeShape }> = [
    { regex: /^([a-zA-Z0-9_-]+)\[\((.+)\)\]$/, shape: 'cylinder' },
    { regex: /^([a-zA-Z0-9_-]+)\(\[(.+)\]\)$/, shape: 'actor' },
    { regex: /^([a-zA-Z0-9_-]+)\(\((.+)\)\)$/, shape: 'circle' },
    { regex: /^([a-zA-Z0-9_-]+)\{\{(.+)\}\}$/, shape: 'server' },
    { regex: /^([a-zA-Z0-9_-]+)\{(.+)\}$/, shape: 'diamond' },
    { regex: /^([a-zA-Z0-9_-]+)\((.+)\)$/, shape: 'rounded' },
    { regex: /^([a-zA-Z0-9_-]+)\[(.+)\]$/, shape: 'rectangle' },
  ];

  for (const { regex, shape } of patterns) {
    const match = trimmed.match(regex);
    if (match) {
      return {
        id: match[1],
        label: match[2].replace(/^["']|["']$/g, '').trim(),
        shape,
      };
    }
  }

  const cleanId = trimmed.replace(/[^a-zA-Z0-9_-]/g, '_') || 'node';
  return { id: cleanId, label: trimmed, shape: 'rectangle' };
}

export function mermaidToDiagram(code: string): {
  nodes: SerializedNode[];
  edges: SerializedEdge[];
  detectedType: DiagramType;
} {
  const lines = code
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%'));

  if (lines.length === 0) {
    return { nodes: [], edges: [], detectedType: 'flowchart' };
  }

  const header = lines[0].toLowerCase();

  // Handle ER Diagram
  if (header.startsWith('erdiagram')) {
    const entityMap = new Map<string, { fields: ErdField[] }>();
    const edges: SerializedEdge[] = [];
    let currentEntity: string | null = null;

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (line === '}') {
        currentEntity = null;
        continue;
      }
      if (currentEntity) {
        const parts = line.split(/\s+/);
        if (parts.length >= 2) {
          const entry = entityMap.get(currentEntity)!;
          entry.fields.push({
            type: parts[0],
            name: parts[1],
            key: parts[2] === 'PK' || parts[2] === 'FK' ? parts[2] : '',
          });
        }
        continue;
      }
      const blockStart = line.match(/^([a-zA-Z0-9_-]+)\s*\{$/);
      if (blockStart) {
        currentEntity = blockStart[1];
        if (!entityMap.has(currentEntity)) {
          entityMap.set(currentEntity, { fields: [] });
        }
        continue;
      }
      const relMatch = line.match(
        /^([a-zA-Z0-9_-]+)\s+[|o}{]{1,2}--[|o}{]{1,2}\s+([a-zA-Z0-9_-]+)\s*(?::\s*"?([^"]+)"?)?$/
      );
      if (relMatch) {
        const [, src, tgt, relLabel] = relMatch;
        if (!entityMap.has(src)) entityMap.set(src, { fields: [] });
        if (!entityMap.has(tgt)) entityMap.set(tgt, { fields: [] });
        edges.push({
          id: `er_e_${edges.length + 1}`,
          source: src,
          target: tgt,
          label: relLabel?.trim(),
          type: 'smoothstep',
        });
      }
    }

    const nodes: SerializedNode[] = Array.from(entityMap.entries()).map(([name, info], idx) => ({
      id: name,
      type: 'diagramNode',
      position: { x: 60 + (idx % 3) * 320, y: 60 + Math.floor(idx / 3) * 240 },
      data: {
        label: name,
        shape: 'erd',
        accentColor: idx % 2 === 0 ? 'blue' : 'violet',
        fields: info.fields,
      },
    }));

    return { nodes, edges, detectedType: 'erd' };
  }

  // Handle Sequence Diagram
  if (header.startsWith('sequencediagram')) {
    const participants = new Map<string, string>();
    const edges: SerializedEdge[] = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const partMatch = line.match(/^(?:participant|actor)\s+([a-zA-Z0-9_-]+)(?:\s+as\s+(.+))?$/i);
      if (partMatch) {
        participants.set(partMatch[1], (partMatch[2] || partMatch[1]).trim());
        continue;
      }
      const msgMatch = line.match(/^([a-zA-Z0-9_-]+)\s*(-->>|->>|-->|->)\s*([a-zA-Z0-9_-]+)\s*:\s*(.+)$/);
      if (msgMatch) {
        const [, src, arrow, tgt, msg] = msgMatch;
        if (!participants.has(src)) participants.set(src, src);
        if (!participants.has(tgt)) participants.set(tgt, tgt);
        edges.push({
          id: `seq_e_${edges.length + 1}`,
          source: src,
          target: tgt,
          label: msg.trim(),
          type: 'smoothstep',
          animated: arrow.includes('--'),
        });
      }
    }

    const nodes: SerializedNode[] = Array.from(participants.entries()).map(([id, label], idx) => ({
      id,
      type: 'diagramNode',
      position: { x: 60 + idx * 270, y: 140 },
      data: {
        label,
        shape: idx === 0 ? 'actor' : 'server',
        accentColor: idx % 2 === 0 ? 'blue' : 'violet',
      },
    }));

    return { nodes, edges, detectedType: 'sequence' };
  }

  // Flowchart / Graph parser
  const isTopDown = /\b(TD|TB)\b/i.test(header);
  const nodeMap = new Map<string, { label: string; shape: NodeShape }>();
  const edges: SerializedEdge[] = [];

  const registerNode = (parsed: { id: string; label: string; shape: NodeShape }) => {
    const existing = nodeMap.get(parsed.id);
    if (!existing) {
      nodeMap.set(parsed.id, { label: parsed.label, shape: parsed.shape });
    } else if (parsed.label !== parsed.id) {
      nodeMap.set(parsed.id, {
        label: parsed.label,
        shape: parsed.shape !== 'rectangle' ? parsed.shape : existing.shape,
      });
    }
  };

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^(subgraph|end|style|classDef|class|click)\b/i.test(line)) continue;

    // Match A -->|label| B or A -.-> B or A -- label --> B
    const edgeWithPipe = line.match(/^(.+?)\s+(-->|-.->|==>|--)\s*\|([^|]+)\|\s*(.+)$/);
    const edgeWithInlineLabel = line.match(/^(.+?)\s+--\s+([^-]+?)\s+-->\s*(.+)$/);
    const simpleEdge = line.match(/^(.+?)\s+(-->|-.->|==>|--)\s+(.+)$/);

    if (edgeWithPipe) {
      const left = parseNodeToken(edgeWithPipe[1]);
      const arrow = edgeWithPipe[2];
      const label = edgeWithPipe[3].trim();
      const right = parseNodeToken(edgeWithPipe[4]);
      registerNode(left);
      registerNode(right);
      edges.push({
        id: `m_e_${edges.length + 1}`,
        source: left.id,
        target: right.id,
        label,
        type: 'smoothstep',
        animated: arrow === '-.->',
      });
    } else if (edgeWithInlineLabel) {
      const left = parseNodeToken(edgeWithInlineLabel[1]);
      const label = edgeWithInlineLabel[2].trim();
      const right = parseNodeToken(edgeWithInlineLabel[3]);
      registerNode(left);
      registerNode(right);
      edges.push({
        id: `m_e_${edges.length + 1}`,
        source: left.id,
        target: right.id,
        label,
        type: 'smoothstep',
      });
    } else if (simpleEdge) {
      const left = parseNodeToken(simpleEdge[1]);
      const arrow = simpleEdge[2];
      const right = parseNodeToken(simpleEdge[3]);
      registerNode(left);
      registerNode(right);
      edges.push({
        id: `m_e_${edges.length + 1}`,
        source: left.id,
        target: right.id,
        type: 'smoothstep',
        animated: arrow === '-.->',
      });
    } else {
      const single = parseNodeToken(line);
      if (single.id) registerNode(single);
    }
  }

  // Compute simple topological depth for clean layout
  const depth = new Map<string, number>();
  const keys = Array.from(nodeMap.keys());
  keys.forEach((k) => depth.set(k, 0));
  for (let pass = 0; pass < keys.length; pass++) {
    for (const e of edges) {
      const dSrc = depth.get(e.source) ?? 0;
      const dTgt = depth.get(e.target) ?? 0;
      if (dTgt <= dSrc) {
        depth.set(e.target, dSrc + 1);
      }
    }
  }

  const levelCounts = new Map<number, number>();
  const nodes: SerializedNode[] = keys.map((id) => {
    const info = nodeMap.get(id)!;
    const lvl = depth.get(id) ?? 0;
    const idxInLevel = levelCounts.get(lvl) ?? 0;
    levelCounts.set(lvl, idxInLevel + 1);

    const x = isTopDown ? 80 + idxInLevel * 260 : 60 + lvl * 270;
    const y = isTopDown ? 60 + lvl * 150 : 80 + idxInLevel * 140;

    return {
      id,
      type: 'diagramNode',
      position: { x, y },
      data: {
        label: info.label,
        shape: info.shape,
        accentColor:
          info.shape === 'diamond'
            ? 'amber'
            : info.shape === 'cylinder'
            ? 'cyan'
            : info.shape === 'circle'
            ? 'emerald'
            : 'blue',
      },
    };
  });

  return { nodes, edges, detectedType: 'flowchart' };
}
