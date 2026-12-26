import { useRef, type MouseEvent as PointerDown } from 'react';
import { Button, HoldButton } from '@cluaiz/ui/button';
import { ChatSelectionBar } from '@cluaiz/ui/chat';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Archive, ArchiveRestore, Eye, MessageSquare, Tag, Trash2 } from '@cluaiz/ui/icon';
import { ResizableDivider } from '@cluaiz/ui/layout';
import { Dialog } from '@cluaiz/ui/overlay';
import type { ChatChange } from '../../data/chatRecords.ts';
import type { ChatsQuestion } from './useQuestion.ts';
import type { Picked } from './usePicked.ts';

export const LIST_WIDTH = { least: 260, start: 392, most: 480, /** of the page at most */ share: 0.45 };
const KEYS = [['↑ ↓', 'From chat to chat in the list'], ['J', 'Next chat'], ['K', 'Chat before'], ['R', 'Write a reply'], ['N', 'Write a note for your team, in the details'], ['E', 'Archive'], ['/', 'Search'], ['?', 'This list']];

/** Under the list while chats are being selected, and while many are being deleted */
export function PickedBar({ picked, total, archived, deleteOff, busy, onChange, onArchive, onLabel, onDelete }: {
    picked: Picked; total: number | null; archived: boolean;
    /** Why nothing can be deleted; empty when it can */
    deleteOff: string; /** What is being done now, in words */ busy: string | null; onChange(wanted: ChatChange): void; onArchive(): void; onLabel(): void; onDelete(): void;
}) {
    const { count, all } = picked, none = count === 0;
    return <ChatSelectionBar busy={busy ?? undefined} text={count === null ? 'All that match' : `${count.toLocaleString()} selected`} onEnd={picked.end}
        allLabel={all ? 'Select none' : `Select all${total !== null ? ` ${total.toLocaleString()}` : ' that match'}`} onAll={() => picked.start(!all)}
        note={deleteOff && `Delete: ${deleteOff.toLowerCase()}.`} actions={[
            { id: 'read', label: 'Read', icon: <Eye />, disabled: none, onAct: () => onChange({ read: true }) },
            { id: 'label', label: 'Label', icon: <Tag />, disabled: none, onAct: onLabel },
            { id: 'archive', label: archived ? 'Unarchive' : 'Archive', icon: archived ? <ArchiveRestore /> : <Archive />, disabled: none, onAct: onArchive },
            { id: 'delete', label: 'Delete', icon: <Trash2 />, danger: true, disabled: none || deleteOff !== '', onAct: onDelete },
        ]} />;
}

/** What "all that match" means. Chats that were ticked one by one have no such line: a filter says nothing about them. */
function WhatMatches({ filter, taken }: { filter: string; taken: number }) {
    return <p className="m-0">{filter ? <>Filter that is on: <strong className="font-semibold text-[var(--text-primary)]">{filter}</strong>.</> : 'These are all chats of the Inbox. Archived and blocked ones are not among them.'}
        {taken > 0 && ` ${taken.toLocaleString()} that you took off ${taken === 1 ? 'stays' : 'stay'} as ${taken === 1 ? 'it is' : 'they are'}.`}</p>;
}

/** The question before all that match are archived, or brought back: there is no Undo for them */
export function ArchiveDialog({ question, filter, archived, onConfirm, onClose }: { question: ChatsQuestion | null; filter: string; /** They are archived now */ archived: boolean; onConfirm(): void; onClose(): void }) {
    const last = useRef(question);
    if (question) last.current = question;
    const { target, count, problem } = question ?? last.current ?? { target: { ids: [] }, count: 0 }, what = count === null ? 'the selected chats' : `${count.toLocaleString()} ${count === 1 ? 'chat' : 'chats'}`;
    return <Dialog open={question !== null} onClose={onClose} size="sm" title={archived ? `Bring ${what} back?` : `Archive ${what}?`}
        actions={[{ label: 'Cancel', onClick: onClose }, { label: `${archived ? 'Bring back' : 'Archive'}${count ? ` ${count.toLocaleString()}` : ''}`, variant: 'default', disabled: !count, onClick: onConfirm }]}>
        <div className="space-y-sm text-sm text-[var(--text-secondary)]">
            {count === null && !problem && <p role="status" className="m-0">Counting the chats…</p>}
            {problem && <p role="alert" className="m-0 text-[var(--text-primary)]">{problem}</p>}
            {'except' in target && <WhatMatches filter={filter} taken={'except' in target ? target.except.length : 0} />}
            <p className="m-0">{archived ? 'They go back to the Inbox.' : 'They leave the Inbox and stay under Archived.'} There is no Undo for so many at once.</p>
        </div>
    </Dialog>;
}

/** The question before chats are deleted. The button must be held, so that neither a slip nor a key does it. */
export function DeleteDialog({ question, filter, onConfirm, onClose }: { question: ChatsQuestion | null; /** What narrows the list now, in words */ filter: string; onConfirm(): void; onClose(): void }) {
    // While the dialog fades away it keeps its words
    const last = useRef(question);
    if (question) last.current = question;
    const { target, name, count, problem } = question ?? last.current ?? { target: { ids: [] }, count: 0 }, many = count !== null && count !== 1, taken = 'except' in target ? target.except.length : 0;
    const what = count === null ? 'the selected chats' : name && !many ? `the chat with ${name.startsWith('+') ? name.replace(/ /g, '\u00a0') : name}` : `${count.toLocaleString()} ${many ? 'chats' : 'chat'}`;
    return <Dialog open={question !== null} onClose={onClose} size="sm" tone="danger" title={`Delete ${what}?`}>
        <div className="space-y-sm text-sm text-[var(--text-secondary)]">
            {count === null && !problem && <p role="status" className="m-0">Counting the chats…</p>}
            {problem && <p role="alert" className="m-0 text-[var(--text-primary)]">{problem}</p>}
            {'except' in target && <WhatMatches filter={filter} taken={taken} />}
            <p className="m-0">The messages, notes and visitor details of {many || count === null ? 'these chats' : 'this chat'} go, for your whole team. Leads stay.</p>
            <p className="m-0 font-semibold text-[var(--text-primary)]">This cannot be undone.</p>
        </div>
        <div className="mt-lg flex flex-wrap justify-end gap-sm"><Button variant="secondary" onClick={onClose}>Cancel</Button>
            <HoldButton tone="danger" disabled={!count} icon={<Trash2 size={14} />} doneIcon={<Trash2 size={14} />} doneLabel="Deleting…" onHold={onConfirm}>{many && count !== null ? `Hold to delete ${count.toLocaleString()}` : 'Hold to delete'}</HoldButton></div>
    </Dialog>;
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
