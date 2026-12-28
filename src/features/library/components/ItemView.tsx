import React, { useEffect, useRef, useState } from 'react';
import { ChatArtifactView, type ArtifactKind } from '@cluaiz/ui/chat';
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
import { FileView, fileKind } from './FileView';
import { MenuRows } from './LibraryAssetParts';
import { isTauri } from '../../../api/client/ipc';
import { FILE_ACTION, fileOf, tried, useItemActions } from './useItemActions';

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

    const file = <IconButton size="sm" aria-label={FILE_ACTION.label} title={FILE_ACTION.label} onClick={() => void tried(fileOf(item, version))}><FILE_ACTION.icon aria-hidden="true" /></IconButton>;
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
            {content?.text !== undefined && isKind(item.type) && !fileKind(item.extension)
                ? <ChatArtifactView key={of} onBack={onBack} download={!isTauri()} actions={isTauri() ? <>{file}{actions}</> : actions} renderCode={renderCode} renderDocument={renderDocument} frameAddress={nativeApi.pageFrameAddress}
                    artifact={{ kind: item.type, title: item.title, file: fileName(item.title, item.extension), lines: content.text.trimEnd().split('\n').length, text: content.text }} />
                : <>
                    <PageBar className="bg-[var(--bg-secondary)]" onBack={onBack} title={item.title} actions={<div className="flex items-center gap-xs">{file}{actions}</div>} />
                    {content ? <OtherContent key={of} item={item} content={content} action={<Button type="button" size="sm" variant="secondary" onClick={() => void tried(fileOf(item, version))}>{FILE_ACTION.label}</Button>} />
                        : read?.of === of ? <EmptyState className="flex-1" title="The content could not be read" description={read.error}
                            action={<Button type="button" size="sm" onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />
                            : <PageSkeleton variant="cards" count={1} label="Loading the item" />}
                </>}
        </div>
        {dialogs}
    </div>;
}

/** What is no page, drawing or document: a picture, a table or a PDF as it is, text as it is, and the rest only as a file. */
function OtherContent({ item, content: { text, data_base64 }, action }: { item: ArtifactItem; content: ArtifactContent; action: React.ReactNode }) {
    if (fileKind(item.extension)) return <FileView extension={item.extension} name={item.title} content={{ text, base64: data_base64 }} action={action} />;
    if (item.type === 'picture' && data_base64) {
        // An <img> runs nothing and loads nothing, so it needs no frame and no word about what a page can send
        return <div className="flex min-h-0 flex-1 items-center justify-center p-md"><img alt={item.title} src={`data:${sniffMimeType(data_base64, item.extension)};base64,${data_base64}`} className="max-h-full max-w-full object-contain" /></div>;
    }
    if (text !== undefined) return <pre className="m-0 min-h-0 flex-1 overflow-auto whitespace-pre-wrap p-md font-mono text-sm text-[var(--text-primary)] custom-scrollbar [overflow-wrap:anywhere]">{text}</pre>;
    return <EmptyState className="flex-1" title="There is no preview for this file" action={action} />;
}
