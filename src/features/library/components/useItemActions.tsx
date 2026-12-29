import React, { useEffect, useState } from 'react';
import { revealItemInDir } from '@tauri-apps/plugin-opener';
import { isTauri } from '../../../api/client/ipc';
import { FolderOpen, Lucide } from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { DropdownItem } from '@cluaiz/ui/select';
import { toast } from '@cluaiz/ui/feedback';
import { artifactsApi, type ArtifactContent, type ArtifactItem } from '../../../api/engine/artifacts/artifacts.api';
import { errorMessage } from '../../../api/client/errors';
import { changeArtifact, lookAt, removeArtifact, restoreArtifact, separateArtifact, trashArtifact, useArtifactItems } from '../../../store/library/useArtifactItems';
import { useChatStore } from '../../../store/chat/useChatStore';
import { openChatAt } from '../../chat/utils/openChatAt';
import { base64ToBlob } from '../../../utils/mimeSniffer';
import { fileName } from '../libraryList';
import { formatBytes, formatDate } from './LibraryAssetParts';

const icon = 'h-3.5 w-3.5';

/** Runs a change and says so when it fails. */
export async function tried(change: Promise<unknown>): Promise<boolean> {
    try { await change; return true; } catch (error) { toast.error(errorMessage(error)); return false; }
}

function saveCopy({ artifact, text, data_base64 }: ArtifactContent): void {
    const url = URL.createObjectURL(data_base64 === undefined ? new Blob([text ?? '']) : base64ToBlob(data_base64, 'application/octet-stream'));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName(artifact.title, artifact.extension);
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The desktop App shows the file where it is. A browser cannot, and with an Engine on another computer there is no file here: both get a copy. */
export const FILE_ACTION = isTauri() ? { label: 'Show in folder', icon: FolderOpen } : { label: 'Download', icon: Lucide.Download };
export async function fileOf(item: ArtifactItem, version?: number): Promise<void> {
    // Where it is needs no content, which can be a long video
    const path = isTauri() ? (await artifactsApi.describe(item.id, version)).path : undefined;
    if (path) return revealItemInDir(path);
    saveCopy(await artifactsApi.get(item.id, version));
    if (isTauri()) toast.info('The Engine runs on another computer, so a copy was downloaded.');
}

type Asked = { what: 'rename' | 'versions' | 'remove'; id: string };

/**
 * What can be done with something the AI made: the rows of its "..." menu, and the dialogs they open.
 * `open` shows an item, with a version that one; `gone` is told when an item went to Trash or was removed.
 */
export function useItemActions({ open, gone }: { open: (id: string, version?: number) => void; gone?: (id: string) => void }) {
    const [asked, setAsked] = useState<Asked | null>(null);
    const close = () => setAsked(null);
    const item = useArtifactItems(state => asked ? state.items[asked.id] : undefined);

    const trash = async ({ id, title }: ArtifactItem) => {
        if (!await tried(trashArtifact(id))) return;
        gone?.(id);
        toast.success(`"${title}" is in Trash`, { action: { label: 'Undo', variant: 'secondary', onClick: () => void tried(restoreArtifact(id)) } });
    };

    /** `opened`: the item is on the screen already */
    const menu = (item: ArtifactItem, opened = false): React.ReactNode => {
        const { id, title, starred, pinned, session_id, message_id } = item;
        if (item.deleted) return <>
            {!opened && <DropdownItem icon={<Lucide.Eye className={icon} />} onClick={() => open(id)}>Open</DropdownItem>}
            <DropdownItem icon={<Lucide.RotateCcw className={icon} />} onClick={() => void tried(restoreArtifact(id)).then(done => { if (done) toast.success(`"${title}" is restored`); })}>Restore</DropdownItem>
            <div role="separator" className="ui-dd-separator" />
            <DropdownItem danger icon={<Lucide.Trash2 className={icon} />} onClick={() => setAsked({ what: 'remove', id })}>Delete forever</DropdownItem>
        </>;
        const chat = session_id && useChatStore.getState().sessions[session_id];
        return <>
            {!opened && <DropdownItem icon={<Lucide.Eye className={icon} />} onClick={() => open(id)}>Open</DropdownItem>}
            {chat && <DropdownItem icon={<Lucide.MessageSquare className={icon} />} onClick={() => void openChatAt(chat.id, message_id)}>Open chat</DropdownItem>}
            <DropdownItem icon={<Lucide.Pencil className={icon} />} onClick={() => setAsked({ what: 'rename', id })}>Rename</DropdownItem>
            <DropdownItem icon={<Lucide.Star className={icon} />} onClick={() => void tried(changeArtifact(id, { starred: !starred }))}>{starred ? 'Remove star' : 'Star'}</DropdownItem>
            <DropdownItem icon={pinned ? <Lucide.PinOff className={icon} /> : <Lucide.Pin className={icon} />} onClick={() => void tried(changeArtifact(id, { pinned: !pinned }))}>{pinned ? 'Unpin' : 'Pin'}</DropdownItem>
            {!opened && <DropdownItem icon={<FILE_ACTION.icon className={icon} />} onClick={() => void tried(fileOf(item))}>{FILE_ACTION.label}</DropdownItem>}
            <DropdownItem icon={<Lucide.History className={icon} />} onClick={() => setAsked({ what: 'versions', id })}>Versions</DropdownItem>
            <div role="separator" className="ui-dd-separator" />
            <DropdownItem danger icon={<Lucide.Trash2 className={icon} />} onClick={() => void trash(item)}>Move to Trash</DropdownItem>
        </>;
    };

    const dialogs = <>
        <RenameDialog key={asked?.what === 'rename' ? asked.id : 'closed'} item={asked?.what === 'rename' ? item : undefined} onClose={close} />
        <VersionsDialog item={asked?.what === 'versions' ? item : undefined} onClose={close} open={open} />
        <Dialog open={asked?.what === 'remove' && Boolean(item)} size="sm" tone="danger" title="Delete forever"
            description={`"${item?.title}" and all its versions will be removed. This cannot be undone.`} onClose={close}
            actions={[{ label: 'Cancel', onClick: close }, { label: 'Delete forever', danger: true, onClick: () => {
                const id = asked!.id;
                close();
                void tried(removeArtifact(id)).then(done => { if (done) gone?.(id); });
            } }]} />
    </>;
    return { menu, dialogs, showVersions: (id: string) => setAsked({ what: 'versions', id }) };
}

function RenameDialog({ item, onClose }: { item?: ArtifactItem; onClose: () => void }) {
    const [title, setTitle] = useState(item?.title ?? ''), [busy, setBusy] = useState(false);
    const name = title.trim();
    return <Dialog open={Boolean(item)} size="sm" title="Rename" onClose={onClose}
        onSubmit={event => {
            event.preventDefault();
            if (!item || !name || busy) return;
            if (name === item.title) return onClose();
            setBusy(true);
            void tried(changeArtifact(item.id, { title: name })).then(done => { setBusy(false); if (done) onClose(); });
        }}
        actions={[{ label: 'Cancel', onClick: onClose }, { label: 'Rename', type: 'submit', loading: busy, disabled: !name }]}>
        <Input value={title} onChange={event => setTitle(event.target.value)} aria-label="Name" onFocus={event => event.target.select()} />
    </Dialog>;
}

function VersionsDialog({ item, onClose, open }: { item?: ArtifactItem; onClose: () => void; open: (id: string, version?: number) => void }) {
    const versions = useArtifactItems(state => item ? state.versions[item.id] : undefined);
    const [busy, setBusy] = useState(false);
    const id = item?.id;
    useEffect(() => { if (id) void lookAt(id); }, [id]);
    const run = async (change: Promise<unknown>) => { setBusy(true); try { return await tried(change); } finally { setBusy(false); } };
    return <Dialog open={Boolean(item)} size="md" title="Versions" description={item?.title} onClose={onClose}>
        <ul aria-label="Versions" className="divide-y divide-[var(--border-color)]/60">
            {item && [...versions ?? []].sort((a, b) => b.number - a.number).map(({ number, created, size }) => {
                const newest = number === item.version;
                return <li key={number} className="flex flex-wrap items-center gap-sm py-sm text-sm">
                    <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-[var(--text-primary)]">Version {number}{newest ? ' · Newest' : ''}</span>
                        <span className="block text-xs tabular-nums text-[var(--text-muted)]">{formatDate(Date.parse(created))} · {formatBytes(size)}</span>
                    </span>
                    <Button type="button" size="sm" variant="ghost" onClick={() => { onClose(); open(item.id, newest ? undefined : number); }}>Open</Button>
                    {!item.deleted && !newest && <Button type="button" size="sm" variant="ghost" disabled={busy}
                        onClick={() => void run(restoreArtifact(item.id, number))}>Restore</Button>}
                    {!item.deleted && (versions?.length ?? 0) > 1 && <Button type="button" size="sm" variant="ghost" disabled={busy}
                        onClick={() => void run(separateArtifact(item.id, number).then(made => toast.success(`"${made.title}" is an item of its own now`)))}>Make separate</Button>}
                </li>;
            })}
        </ul>
        {item && !versions && <p role="status" className="text-sm text-[var(--text-muted)]">Loading versions</p>}
    </Dialog>;
}
