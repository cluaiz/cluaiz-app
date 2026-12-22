export interface TreeNodeLike {
    id: string;
    path: string;
    isFolder: boolean;
    children?: readonly TreeNodeLike[];
}

export type VisibleTreeRow<T extends TreeNodeLike = TreeNodeLike> =
    | { kind: 'node'; key: string; node: T; depth: number }
    | { kind: 'create'; key: string; parentPath: string; depth: number }
    | { kind: 'loading'; key: string; parentPath: string; depth: number };

export const TREE_ROW_HEIGHT = 28;
export const TREE_OVERSCAN = 12;

/** Flattens expanded tree nodes into a single list so large folders virtualize cleanly. */
export function flattenVisibleTree<T extends TreeNodeLike>(
    nodes: readonly T[],
    expandedFolders: Record<string, boolean>,
    loadingFolders: Record<string, boolean>,
    creatingParent: string | null,
): VisibleTreeRow<T>[] {
    const rows: VisibleTreeRow<T>[] = [];

    const visit = (list: readonly T[], depth: number) => {
        for (const node of list) {
            rows.push({ kind: 'node', key: node.id, node, depth });
            if (node.isFolder && expandedFolders[node.path]) {
                if (creatingParent === node.path) {
                    rows.push({ kind: 'create', key: `create:${node.path}`, parentPath: node.path, depth: depth + 1 });
                }
                const children = (node.children ?? []) as readonly T[];
                if (loadingFolders[node.path] && children.length === 0) {
                    rows.push({ kind: 'loading', key: `loading:${node.path}`, parentPath: node.path, depth: depth + 1 });
                } else if (children.length > 0) {
                    visit(children, depth + 1);
                }
            }
        }
    };

    visit(nodes, 0);
    return rows;
}

/** Returns the visible slice [start, end) for a fixed-height scrollable list. */
export function visibleWindow(
    total: number,
    scrollTop: number,
    viewportHeight: number,
    rowHeight: number = TREE_ROW_HEIGHT,
    overscan: number = TREE_OVERSCAN,
) {
    const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
    const visibleCount = Math.ceil(Math.max(viewportHeight, 300) / rowHeight) + overscan * 2;
    const end = Math.min(total, start + visibleCount);
    return { start, end, totalHeight: total * rowHeight, offsetY: start * rowHeight };
}
