import { Archive, ArchiveRestore, Eye, EyeOff, ShieldAlert, Pin, PinOff, Star, Tag } from '@cluaiz/ui/icon';
import type { MenuAction } from '@cluaiz/ui/menu';
import type { ChatChange, ChatRow } from '../../data/chatRecords.ts';

export interface ChatAction extends MenuAction { /** Left out when the action asks something first */ change?: ChatChange }

/** What can be done with a chat: the same rows for a right click in the list and the menu of the open chat */
export function chatActions(row: ChatRow): ChatAction[] {
    const pinned = row.pinned_at !== null, archived = row.archived_at !== null, blocked = row.blocked_at !== null, unread = row.unread_operator_count > 0;
    return [
        { id: 'pin', label: pinned ? 'Unpin' : 'Pin', icon: pinned ? PinOff : Pin, change: { pinned: !pinned } },
        { id: 'favourite', label: row.favourite ? 'Remove from favourites' : 'Add to favourites', icon: Star, change: { favourite: !row.favourite } },
        { id: 'label', label: 'Label', icon: Tag },
        { id: 'unread', label: unread ? 'Mark as read' : 'Mark as unread', icon: unread ? Eye : EyeOff, change: { read: unread } },
        { id: 'archive', label: archived ? 'Unarchive' : 'Archive', icon: archived ? ArchiveRestore : Archive, divider: true, change: { archived: !archived } },
        { id: 'block', label: blocked ? 'Unblock visitor' : 'Block visitor', icon: ShieldAlert, danger: !blocked, change: { blocked: !blocked } },
    ];
}
