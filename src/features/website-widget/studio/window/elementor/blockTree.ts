import type { WindowBlock } from '../windowTypes';

export const isContainerKind = (kind: WindowBlock['kind']): boolean =>
    kind === 'container' || kind === 'columns' || kind === 'grid';

export function findBlock(blocks: WindowBlock[], id: string): WindowBlock | null {
    for (const b of blocks) {
        if (b.id === id) return b;
        if (b.children?.length) {
            const found = findBlock(b.children, id);
            if (found) return found;
        }
    }
    return null;
}

export function findBlockLocation(
    blocks: WindowBlock[],
    id: string,
    parentId: string | null = null,
): { parentId: string | null; index: number; siblings: WindowBlock[] } | null {
    for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.id === id) return { parentId, index: i, siblings: blocks };
        if (b.children?.length) {
            const found = findBlockLocation(b.children, id, b.id);
            if (found) return found;
        }
    }
    return null;
}

export function containsBlock(node: WindowBlock, id: string): boolean {
    if (node.id === id) return true;
    return (node.children ?? []).some(child => containsBlock(child, id));
}

export function updateBlockInTree(
    blocks: WindowBlock[],
    id: string,
    patch: Partial<WindowBlock>,
): WindowBlock[] {
    return blocks.map(b => {
        if (b.id === id) return { ...b, ...patch };
        if (b.children?.length) {
            return { ...b, children: updateBlockInTree(b.children, id, patch) };
        }
        return b;
    });
}

export function deleteBlockFromTree(blocks: WindowBlock[], id: string): WindowBlock[] {
    return blocks
        .filter(b => b.id !== id)
        .map(b => (b.children?.length ? { ...b, children: deleteBlockFromTree(b.children, id) } : b));
}

function reIdTree(blk: WindowBlock): WindowBlock {
    const newId = `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    return {
        ...blk,
        id: newId,
        children: blk.children ? blk.children.map(reIdTree) : undefined,
    };
}

export function duplicateBlockInTree(blocks: WindowBlock[], id: string): { next: WindowBlock[]; newId: string | null } {
    let createdId: string | null = null;
    const walk = (list: WindowBlock[]): WindowBlock[] => {
        const out: WindowBlock[] = [];
        for (const b of list) {
            const updated = b.children?.length ? { ...b, children: walk(b.children) } : b;
            out.push(updated);
            if (b.id === id) {
                const copy = reIdTree(structuredClone(b));
                createdId = copy.id;
                out.push(copy);
            }
        }
        return out;
    };
    return { next: walk(blocks), newId: createdId };
}

export function insertBlockAt(
    blocks: WindowBlock[],
    parentId: string | null,
    index: number | null,
    item: WindowBlock,
): WindowBlock[] {
    if (parentId === null) {
        const next = [...blocks];
        const pos = index === null ? next.length : Math.max(0, Math.min(next.length, index));
        next.splice(pos, 0, item);
        return next;
    }
    return blocks.map(b => {
        if (b.id === parentId) {
            const kids = [...(b.children ?? [])];
            const pos = index === null ? kids.length : Math.max(0, Math.min(kids.length, index));
            kids.splice(pos, 0, item);
            return { ...b, children: kids };
        }
        if (b.children?.length) {
            return { ...b, children: insertBlockAt(b.children, parentId, index, item) };
        }
        return b;
    });
}

export function moveBlockInTree(
    blocks: WindowBlock[],
    blockId: string,
    targetParentId: string | null,
    targetIndex: number | null,
): WindowBlock[] {
    const dragged = findBlock(blocks, blockId);
    if (!dragged) return blocks;
    // Prevent dropping a container inside itself or its own descendant.
    if (targetParentId && containsBlock(dragged, targetParentId)) return blocks;

    const src = findBlockLocation(blocks, blockId);
    let adjIndex = targetIndex;
    if (src && src.parentId === targetParentId && targetIndex !== null && src.index < targetIndex) {
        adjIndex = Math.max(0, targetIndex - 1);
    }
    const without = deleteBlockFromTree(blocks, blockId);
    return insertBlockAt(without, targetParentId, adjIndex, dragged);
}

export function moveBlockByDelta(blocks: WindowBlock[], blockId: string, delta: -1 | 1): WindowBlock[] {
    const loc = findBlockLocation(blocks, blockId);
    if (!loc) return blocks;
    const target = loc.index + delta;
    if (target < 0 || target >= loc.siblings.length) return blocks;
    const without = deleteBlockFromTree(blocks, blockId);
    const node = loc.siblings[loc.index];
    return insertBlockAt(without, loc.parentId, target, node);
}

export function countBlocks(blocks: WindowBlock[]): number {
    return blocks.reduce((sum, b) => sum + 1 + (b.children ? countBlocks(b.children) : 0), 0);
}
