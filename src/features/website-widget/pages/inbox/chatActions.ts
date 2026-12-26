import { Archive, ArchiveRestore, CheckSquare, Eye, EyeOff, ShieldAlert, Pin, PinOff, Star, Tag, Trash2 } from '@cluaiz/ui/icon';
import type { MenuAction } from '@cluaiz/ui/menu';
import type { ChatChange, ChatRow } from '../../data/chatRecords.ts';

export interface ChatAction extends MenuAction { /** Left out when the action asks something first */ change?: ChatChange }

export interface ChatActionsFor {
    /** The menu of a row: only there "Select" makes sense, because the ticks are in the list */
    inList?: boolean;
    /** Why this chat cannot be deleted; empty when it can */
    deleteOff: string;
}

/** What can be done with a chat: the same rows for a right click in the list and the menu of the open chat */
export function chatActions(row: ChatRow, { inList = false, deleteOff }: ChatActionsFor): ChatAction[] {
    const pinned = row.pinned_at !== null, archived = row.archived_at !== null, blocked = row.blocked_at !== null, unread = row.unread_operator_count > 0;
    return [
        ...(inList ? [{ id: 'select', label: 'Select', icon: CheckSquare }] : []),
        { id: 'pin', label: pinned ? 'Unpin' : 'Pin', icon: pinned ? PinOff : Pin, change: { pinned: !pinned } },
        { id: 'favourite', label: row.favourite ? 'Remove from favourites' : 'Add to favourites', icon: Star, change: { favourite: !row.favourite } },
        { id: 'label', label: 'Label', icon: Tag },
        { id: 'unread', label: unread ? 'Mark as read' : 'Mark as unread', icon: unread ? Eye : EyeOff, change: { read: unread } },
        { id: 'archive', label: archived ? 'Unarchive' : 'Archive', icon: archived ? ArchiveRestore : Archive, divider: true, change: { archived: !archived } },
        { id: 'block', label: blocked ? 'Unblock visitor' : 'Block visitor', icon: ShieldAlert, change: { blocked: !blocked } },
        { id: 'delete', label: 'Delete', icon: Trash2, danger: true, divider: true, disabled: deleteOff !== '', hint: deleteOff || undefined },
    ];
}
