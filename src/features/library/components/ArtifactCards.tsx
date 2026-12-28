import React, { useEffect, useRef, useState } from 'react';
import { revealItemInDir } from '@tauri-apps/plugin-opener';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Card, CardMedia } from '@cluaiz/ui/display';
import { Skeleton, toast } from '@cluaiz/ui/feedback';
import { Folder, Lucide } from '@cluaiz/ui/icon';
import { isTauri } from '../../../api/client/ipc';
import type { ArtifactItem } from '../../../api/engine/artifacts/artifacts.api';
import { openChatAt } from '../../chat/utils/openChatAt';
import { openWorkRoute } from '../../notebook/workNavigation';
import { folderOfPath } from '../artifactList';
import { makerOf, pathOf, type Maker } from '../artifactOrigin';
import { kindWord, whenWords } from '../libraryList';
import type { LibraryAsset } from '../types';
import { AssetPreview, useNear } from './AssetPreview';
import { AssetActionMenu, AssetMarks } from './LibraryAssetParts';
import { tried } from './useItemActions';

interface ArtifactProps {
    asset: LibraryAsset;
    onOpen: () => void;
    menu: React.ReactNode;
    /** Not said inside a project or under the heading of one */
    withProject?: boolean;
}

const icon = 'h-3.5 w-3.5 shrink-0';
const none = () => undefined;

/** One line of where an item comes from; with `onClick` it leads there. */
function Line({ icon: Icon, title, onClick, children }: { icon: React.ComponentType<{ className?: string; 'aria-hidden'?: 'true' }>; title?: string; onClick?: () => void; children: React.ReactNode }) {
    const inside = <><Icon className={icon} aria-hidden="true" /><span className="min-w-0 truncate">{children}</span></>;
    return onClick ? <Button variant="bare" type="button" title={title} onClick={onClick} className="flex h-6 min-w-0 max-w-full cursor-pointer items-center gap-xs text-left text-sm text-[var(--text-secondary)] hover:text-[var(--accent-color)] hover:underline">{inside}</Button>
        : <p title={title} className="flex h-6 min-w-0 items-center gap-xs text-sm text-[var(--text-muted)]">{inside}</p>;
}

/** What an answer of the Engine says about an item; undefined while it is asked, null when there is no answer. */
function useAnswer<T>(ask: (() => Promise<T>) | undefined, of: string): T | null | undefined {
    const [found, setFound] = useState<{ of: string; value: T | null }>();
    const wanted = Boolean(ask), question = useRef(ask);
    question.current = ask;
    useEffect(() => {
        if (!wanted) return;
        let here = true;
        question.current!().then(value => { if (here) setFound({ of, value }); }, () => { if (here) setFound({ of, value: null }); });
        return () => { here = false; };
    }, [wanted, of]);
    return found?.of === of ? found.value : undefined;
}

const MADE_BY: Record<Exclude<Maker['kind'], 'chat'>, (title: string) => string> = {
    automation: title => title ? `Automation: ${title}` : 'An automation', gone: () => 'Its chat was deleted', none: () => 'No chat is saved with it',
};

/** The chat that made it, or what did */
function MadeIn({ asset, item, near }: { asset: LibraryAsset; item: ArtifactItem; near: boolean }) {
    const [usage] = asset.usages, maker = useAnswer(!usage && near ? () => makerOf(item) : undefined, `${item.session_id}`);
    const chat = usage ? { id: usage.sessionId, title: usage.sessionTitle } : maker && 'title' in maker && maker.kind === 'chat' ? maker : undefined;
    if (chat) return <Line icon={Lucide.MessageSquare} title={`Open the chat "${chat.title}"`} onClick={() => void openChatAt(chat.id, item.message_id)}>{chat.title}</Line>;
    if (!maker) return <div className="flex h-6 items-center">{maker === undefined && <Skeleton className="h-3 w-28" />}</div>;
    return <Line icon={maker.kind === 'automation' ? Lucide.Workflow : Lucide.MessageSquare}>{maker.kind !== 'chat' && MADE_BY[maker.kind]('title' in maker ? maker.title : '')}</Line>;
}

/** The folder it lies in, to copy and, on the desktop, to open */
function Place({ item, near }: { item: ArtifactItem; near: boolean }) {
    const path = useAnswer(near ? () => pathOf(item) : undefined, `${item.id}\n${item.version}`);
    if (path === undefined) return <div className="flex h-6 items-center"><Skeleton className="h-3 w-40" /></div>;
    if (!path) return <Line icon={Lucide.HardDrive}>{path === null ? 'Its folder could not be read' : 'On the computer of the Engine'}</Line>;
    const folder = folderOfPath(path);
    return <div data-artifact-folder className="flex h-6 min-w-0 items-center gap-xs text-sm text-[var(--text-muted)]">
        <Lucide.HardDrive className={icon} aria-hidden="true" />
        {/* The end of a long path says most, so its start is cut */}
        <span title={folder} className="min-w-0 truncate [direction:rtl]"><bdi dir="ltr">{folder}</bdi></span>
        <IconButton size="xs" aria-label="Copy path" title="Copy path" onClick={() => void tried(navigator.clipboard.writeText(folder).then(() => { toast.success('Path copied'); }))}><Lucide.Copy aria-hidden="true" /></IconButton>
        {isTauri() && <IconButton size="xs" aria-label="Show in folder" title="Show in folder" onClick={() => void tried(revealItemInDir(path))}><Lucide.ExternalLink aria-hidden="true" /></IconButton>}
    </div>;
}

const Facts = ({ asset, near, withProject }: { asset: LibraryAsset; near: boolean; withProject?: boolean }) => {
    const item = asset.item!, projectId = item.project_id;
    return <div className="min-w-0">
        <MadeIn asset={asset} item={item} near={near} />
        {withProject && projectId && asset.project && <Line icon={Folder} title={`Open the project "${asset.project}"`} onClick={() => openWorkRoute({ viewId: 'all', projectId })}>{asset.project}</Line>}
        <Place item={item} near={near} />
    </div>;
};

const Name = ({ asset, onOpen }: { asset: LibraryAsset; onOpen: () => void }) => <Button variant="bare" type="button" data-asset-name title={asset.name} onClick={onOpen}
    className="line-clamp-2 min-w-0 cursor-pointer text-left text-base font-semibold leading-snug text-[var(--text-primary)] [overflow-wrap:anywhere]"><AssetMarks asset={asset} />{asset.name}</Button>;

function Menu({ asset, onOpen, menu }: ArtifactProps) {
    const [open, setOpen] = useState(false);
    return <AssetActionMenu asset={asset} variant="default" isOpen={open} onToggle={() => setOpen(!open)} onClose={() => setOpen(false)} rows={menu}
        onPreview={onOpen} onOpenWorkspace={none} onDownload={none} onJumpToChat={none} onDelete={none} />;
}

const said = (asset: LibraryAsset) => [kindWord(asset), whenWords(asset.latestTimestamp)].filter(Boolean).join(' · ');

/** A website or an app, large, as it stands. A click opens it and runs it. */
export function AppCard(props: ArtifactProps) {
    const { asset, onOpen, withProject } = props, place = useRef<HTMLDivElement>(null), near = useNear(place);
    return <Card ref={place} padding="none" data-artifact-app className="min-w-0">
        <CardMedia data-asset-preview ratio="16 / 10" className="cursor-pointer" onClick={onOpen}><AssetPreview asset={asset} /></CardMedia>
        <div className="space-y-xs px-md pb-md">
            <div className="flex items-start gap-sm">
                <div className="min-w-0 flex-1"><Name {...props} /><p className="truncate text-sm text-[var(--text-muted)]">{said(asset)}</p></div>
                <Menu {...props} />
            </div>
            <Facts asset={asset} near={near} withProject={withProject} />
        </div>
    </Card>;
}

/** Any other file as one row: a small look at it, its name, and where it comes from and lies. */
export function FileRow(props: ArtifactProps) {
    const { asset, onOpen, withProject } = props, place = useRef<HTMLLIElement>(null), near = useNear(place);
    return <li ref={place} data-artifact-file className="flex min-w-0 items-start gap-md py-md">
        <div data-asset-preview onClick={onOpen} className="aspect-[16/10] w-20 shrink-0 cursor-pointer overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] sm:w-40">
            <div className="h-[200%] w-[200%] origin-top-left scale-50"><AssetPreview asset={asset} small /></div>
        </div>
        <div className="grid min-w-0 flex-1 gap-x-lg gap-y-xs lg:grid-cols-2">
            <div className="min-w-0"><Name {...props} /><p className="truncate text-sm text-[var(--text-muted)]">{said(asset)}</p></div>
            <Facts asset={asset} near={near} withProject={withProject} />
        </div>
        <Menu {...props} />
    </li>;
}
