import React, { useEffect, useRef, useState } from 'react';
import { ChatArtifactView, PageFrame, type ArtifactKind } from '@cluaiz/ui/chat';
import { Lucide } from '@cluaiz/ui/icon';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Dropdown } from '@cluaiz/ui/select';
import { EmptyState, PageSkeleton } from '@cluaiz/ui/feedback';
import { PageBar } from '@cluaiz/ui/layout';
import { nativeApi } from '../../../api/app/native';
import { artifactsApi, type ArtifactContent, type ArtifactItem } from '../../../api/engine/artifacts/artifacts.api';
import { errorMessage } from '../../../api/client/errors';
import { loadArtifacts, restoreArtifact, useArtifactItems } from '../../../store/library/useArtifactItems';
import { renderCode, renderDocument } from '../../../components/connected/Artifact';
import { sniffMimeType } from '../../../utils/mimeSniffer';
import { fileName } from '../libraryList';
import { MenuRows } from './LibraryAssetParts';
import { downloadItem, tried, useItemActions } from './useItemActions';

const isKind = (type: string): type is ArtifactKind => type === 'page' || type === 'drawing' || type === 'document';

interface Read { of: string; content?: ArtifactContent; error?: string }

/** One saved item over the whole page: its content in the closed frame of the chat, and what can be done with it. */
export function ItemView({ id, onBack }: { id: string; onBack: () => void }) {
    const item = useArtifactItems(state => state.items[id]), status = useArtifactItems(state => state.status);
    const [version, setVersion] = useState<number>();
    const [read, setRead] = useState<Read>(), [attempt, setAttempt] = useState(0);
    const [menuOpen, setMenuOpen] = useState(false), more = useRef<HTMLButtonElement>(null);
    const { menu, dialogs, showVersions } = useItemActions({ open: (_, picked) => setVersion(picked), gone: onBack });
    useEffect(() => { void loadArtifacts(); }, []);
    const known = Boolean(item), shown = version ?? item?.version, of = `${id}\n${shown}\n${attempt}`;
    useEffect(() => {
        if (!known) return;
        let here = true;
        artifactsApi.get(id, shown).then(content => { if (here) setRead({ of, content }); }, error => { if (here) setRead({ of, error: errorMessage(error) }); });
        return () => { here = false; };
    }, [id, known, shown, of]);

    if (!item) return status === 'ready' || status === 'failed'
        ? <><PageBar onBack={onBack} title="Artifact" /><EmptyState className="flex-1" title={status === 'ready' ? 'This item is not here any more' : 'The item could not be read'}
            action={<Button type="button" size="sm" onClick={status === 'ready' ? onBack : () => void loadArtifacts()}>{status === 'ready' ? 'Back' : 'Try again'}</Button>} /></>
        : <PageSkeleton variant="cards" count={1} label="Loading the item" />;

    const actions = <>
        {item.version > 1 && <Button type="button" size="sm" variant="ghost" title="Versions" onClick={() => showVersions(id)}>Version {shown}</Button>}
        <IconButton ref={more} size="sm" aria-label="More options" title="More options" onClick={() => setMenuOpen(!menuOpen)}><Lucide.MoreVertical aria-hidden="true" /></IconButton>
        <Dropdown open={menuOpen} onOpenChange={setMenuOpen} anchorRef={more} align="end"><MenuRows>{menu(item, true)}</MenuRows></Dropdown>
    </>;
    const content = read?.of === of ? read.content : undefined;
    return <div className="flex h-full min-h-0 w-full flex-1 flex-col bg-[var(--bg-primary)]" data-artifact-item={id}>
        {(item.deleted || (version && version !== item.version)) && <div role="note" className="flex shrink-0 items-center gap-sm border-b border-[var(--border-color)] px-md py-xs text-xs text-[var(--text-secondary)]">
            <span className="min-w-0 flex-1">{item.deleted ? 'This item is in Trash.' : `This is version ${version}. The newest is version ${item.version}.`}</span>
            {!item.deleted && <Button type="button" variant="secondary" size="sm" onClick={() => setVersion(undefined)}>Show newest</Button>}
            <Button type="button" variant="secondary" size="sm" onClick={() => void tried(restoreArtifact(id, item.deleted ? undefined : version)).then(done => { if (done) setVersion(undefined); })}>
                {item.deleted ? 'Restore' : 'Restore this version'}</Button>
        </div>}
        <div className="flex min-h-0 flex-1 flex-col">
            {content?.text !== undefined && isKind(item.type)
                ? <ChatArtifactView key={of} onBack={onBack} actions={actions} renderCode={renderCode} renderDocument={renderDocument} frameAddress={nativeApi.pageFrameAddress}
                    artifact={{ kind: item.type, title: item.title, file: fileName(item.title, item.extension), lines: content.text.trimEnd().split('\n').length, text: content.text }} />
                : <>
                    <PageBar className="bg-[var(--bg-secondary)]" onBack={onBack} title={item.title} actions={<div className="flex items-center gap-xs">
                        <IconButton size="sm" aria-label="Download" title="Download" onClick={() => void tried(downloadItem(item, version))}><Lucide.Download aria-hidden="true" /></IconButton>{actions}</div>} />
                    {content ? <OtherContent item={item} content={content} />
                        : read?.of === of ? <EmptyState className="flex-1" title="The content could not be read" description={read.error}
                            action={<Button type="button" size="sm" onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />
                            : <PageSkeleton variant="cards" count={1} label="Loading the item" />}
                </>}
        </div>
        {dialogs}
    </div>;
}

/** What is no page, drawing or document: a picture in the same closed frame, text as it is, and the rest only as a file. */
function OtherContent({ item, content: { text, data_base64 } }: { item: ArtifactItem; content: ArtifactContent }) {
    if (item.type === 'picture' && data_base64) {
        const page = `<!doctype html><style>html,body{height:100%;margin:0}body{display:grid;place-items:center}img{max-width:100%;max-height:100%}</style><img alt="" src="data:${sniffMimeType(data_base64, item.extension)};base64,${data_base64}">`;
        return <div className="min-h-0 flex-1"><PageFrame artifact={{ kind: 'page', title: item.title, text: page }} hosts={[]} frameAddress={nativeApi.pageFrameAddress} /></div>;
    }
    if (text !== undefined) return <pre className="m-0 min-h-0 flex-1 overflow-auto whitespace-pre-wrap p-md font-mono text-sm text-[var(--text-primary)] custom-scrollbar [overflow-wrap:anywhere]">{text}</pre>;
    return <EmptyState className="flex-1" title="There is no preview for this file" description="Download it to open it in another program." />;
}
