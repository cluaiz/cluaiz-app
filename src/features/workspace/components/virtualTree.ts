import type { FileTreeNode } from '../types';
import type { VisibleTreeRow as GenericVisibleTreeRow } from '@cluaiz/ui/file';

export { flattenVisibleTree, visibleWindow, TREE_ROW_HEIGHT, TREE_OVERSCAN } from '@cluaiz/ui/file';
export type VisibleTreeRow = GenericVisibleTreeRow<FileTreeNode>;
