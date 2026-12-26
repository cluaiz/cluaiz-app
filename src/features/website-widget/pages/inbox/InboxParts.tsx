import type { MouseEvent as PointerDown } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Archive, ArchiveRestore, Eye, MessageSquare, Tag, X } from '@cluaiz/ui/icon';
import { ResizableDivider } from '@cluaiz/ui/layout';
import { Dialog } from '@cluaiz/ui/overlay';
import type { ChatChange } from '../../data/chatRecords.ts';
import type { Picked } from './usePicked.ts';

export const LIST_WIDTH = { least: 260, start: 360, most: 480, /** of the page at most */ share: 0.45 };
const KEYS = [['J', 'Next chat'], ['K', 'Chat before'], ['R', 'Write a reply'], ['N', 'Write a note for your team, in the details'], ['E', 'Archive'], ['/', 'Search'], ['?', 'This list']];

/** Under the list while chats are being selected */
export function PickedBar({ picked, total, archived, onChange, onLabel }: { picked: Picked; total: number | null; archived: boolean; onChange(wanted: ChatChange): void; onLabel(): void }) {
    const { count, all } = picked;
    return <div role="toolbar" aria-label="Selected chats" className="space-y-sm border-t border-[var(--border-color)] p-sm">
        <div className="flex items-center justify-between gap-sm text-sm text-[var(--text-primary)]"><span role="status">{count === null ? 'All that match' : `${count.toLocaleString()} selected`}</span>
            <Button size="sm" variant="ghost" onClick={() => picked.start(!all)}>{all ? 'Select none' : `Select all${total !== null ? ` ${total.toLocaleString()}` : ' that match'}`}</Button></div>
        <div className="flex gap-sm"><Button size="sm" variant="outline" disabled={count === 0} onClick={() => onChange({ read: true })}><Eye size={14} aria-hidden="true" />Read</Button>
            <Button size="sm" variant="outline" disabled={count === 0} onClick={onLabel}><Tag size={14} aria-hidden="true" />Label</Button>
            <Button size="sm" variant="outline" disabled={count === 0} onClick={() => onChange({ archived: !archived })}>{archived ? <ArchiveRestore size={14} aria-hidden="true" /> : <Archive size={14} aria-hidden="true" />}{archived ? 'Unarchive' : 'Archive'}</Button>
            <IconButton size="sm" iconSize={16} className="ml-auto" aria-label="End the selection" onClick={picked.end}><X /></IconButton></div></div>;
}

/** Sets the width of the list with the mouse or the arrow keys */
export function ListDivider({ width, onWidth }: { width: number; onWidth(next: number): void }) {
    const set = (next: number) => onWidth(Math.min(LIST_WIDTH.most, Math.max(LIST_WIDTH.least, next)));
    const drag = (event: PointerDown) => {
        event.preventDefault();
        const from = event.clientX;
        const move = (now: MouseEvent) => set(width + now.clientX - from);
        const end = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', end); };
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', end);
    };
    return <ResizableDivider onMouseDown={drag} role="separator" aria-orientation="vertical" aria-label="Width of the list" aria-valuenow={width} aria-valuemin={LIST_WIDTH.least} aria-valuemax={LIST_WIDTH.most} tabIndex={0}
        onKeyDown={event => { const by = event.key === 'ArrowLeft' ? -16 : event.key === 'ArrowRight' ? 16 : 0; if (by) { event.preventDefault(); set(width + by); } }} />;
}

export function NoChat({ waiting, onShow }: { waiting: number; onShow(): void }) {
    return <div className="flex h-full items-center justify-center"><EmptyState icon={<MessageSquare />} title="Choose a chat" description={waiting ? `${waiting.toLocaleString()} visitors wait for a person.` : undefined}
        action={waiting ? <Button size="sm" variant="outline" onClick={onShow}>Show them</Button> : undefined} /></div>;
}

export function KeysDialog({ open, onClose }: { open: boolean; onClose(): void }) {
    return <Dialog open={open} onClose={onClose} size="sm" title="Keys" showClose><dl className="m-0 grid grid-cols-[3rem_1fr] items-center gap-y-sm text-sm">
        {KEYS.map(([key, what]) => <div key={key} className="contents"><dt><kbd className="ui-kbd">{key}</kbd></dt><dd className="m-0 text-[var(--text-primary)]">{what}</dd></div>)}</dl>
        <p className="m-0 mt-md text-sm text-[var(--text-secondary)]">They rest while a reply or a note is being written.</p></Dialog>;
}

/** `name` is the visitor to block; `null` keeps it closed */
export function BlockDialog({ name, onBlock, onClose }: { name: string | null; onBlock(): void; onClose(): void }) {
    return <Dialog open={name !== null} onClose={onClose} size="sm" tone="danger" title={`Block ${name ?? ''}?`} description="This visitor can no longer write to you. You can undo it under Blocked."
        actions={[{ label: 'Cancel', onClick: onClose }, { label: 'Block', variant: 'destructive', onClick: () => { onBlock(); onClose(); } }]} />;
}
