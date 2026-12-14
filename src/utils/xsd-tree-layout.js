export const NODE_WIDTH = 240;
export const NODE_HEIGHT = 72;
export const HORIZONTAL_GAP = 64;
export const VERTICAL_GAP = 20;
export const LAYOUT_PADDING = 24;

export function layoutXsdTree(root, collapsedIds = new Set()) {
  if (!root) {
    return { nodes: [], edges: [], width: 0, height: 0 };
  }

  const nodes = [];
  const positions = new Map();
  let nextLeafY = LAYOUT_PADDING;
  let maxDepth = 0;

  function visit(node) {
    const x = LAYOUT_PADDING + node.depth * (NODE_WIDTH + HORIZONTAL_GAP);
    const children = collapsedIds.has(node.id) ? [] : node.children;
    maxDepth = Math.max(maxDepth, node.depth);

    if (children.length === 0) {
      const positioned = { ...node, x, y: nextLeafY, width: NODE_WIDTH, height: NODE_HEIGHT };
      nodes.push(positioned);
      positions.set(node.id, positioned);
      nextLeafY += NODE_HEIGHT + VERTICAL_GAP;
      return positioned;
    }

    const positionedChildren = children.map(visit);
    const y = (positionedChildren[0].y + positionedChildren[positionedChildren.length - 1].y) / 2;
    const positioned = { ...node, x, y, width: NODE_WIDTH, height: NODE_HEIGHT };
    nodes.push(positioned);
    positions.set(node.id, positioned);
    return positioned;
  }

  visit(root);

  const edges = [];
  function collectEdges(node) {
    if (collapsedIds.has(node.id)) return;
    const parent = positions.get(node.id);
    node.children.forEach((child) => {
      const target = positions.get(child.id);
      edges.push({
        id: `${node.id}-${child.id}`,
        from: node.id,
        to: child.id,
        x1: parent.x + NODE_WIDTH,
        y1: parent.y + NODE_HEIGHT / 2,
        x2: target.x,
        y2: target.y + NODE_HEIGHT / 2,
      });
      collectEdges(child);
    });
  }
  collectEdges(root);

  return {
    nodes,
    edges,
    width: LAYOUT_PADDING * 2 + (maxDepth + 1) * NODE_WIDTH + maxDepth * HORIZONTAL_GAP,
    height: nextLeafY - VERTICAL_GAP + LAYOUT_PADDING,
  };
}

export function calculateFitTransform(
  contentWidth,
  contentHeight,
  viewportWidth,
  viewportHeight,
  { padding = 24, minZoom = 0.15, maxZoom = 2 } = {},
) {
  if (!contentWidth || !contentHeight || !viewportWidth || !viewportHeight) {
    return { zoom: 1, x: 0, y: 0 };
  }

  const availableWidth = Math.max(1, viewportWidth - padding * 2);
  const availableHeight = Math.max(1, viewportHeight - padding * 2);
  const rawZoom = Math.min(availableWidth / contentWidth, availableHeight / contentHeight, 1);
  const zoom = Math.min(maxZoom, Math.max(minZoom, rawZoom));

  return {
    zoom,
    x: (viewportWidth - contentWidth * zoom) / 2,
    y: (viewportHeight - contentHeight * zoom) / 2,
  };
}
