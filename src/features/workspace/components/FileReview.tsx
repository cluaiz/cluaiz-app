import { Lucide } from '@cluaiz/ui/icon';
import { applyBlock, blockAt } from './reviewBlock';
import './fileReview.css';
import type { editor } from 'monaco-editor';
import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { CodeEditor } from '@cluaiz/ui/code';
import { toast } from '@cluaiz/ui/feedback';
import type { ProjectFile } from '../types';
import { useProjectStore, waitForWorkspaceWrites } from '../../../store/workspace/useProjectStore';
import { readFileFromDisk, syncFileToDisk } from '../../../store/workspace/workspaceDisk';

const rejectedBlocks = new WeakMap<ProjectFile, string>();

type Props = { file: ProjectFile; projectId: string; root: string };

export function FileReview({ file, projectId, root }: Props) {
    const [busy, setBusy] = useState(false);
    const path = file.path;
    const restoring = file.rejectedVersion !== undefined;
    const view = useRef<editor.IStandaloneDiffEditor | null>(null);
    useLayoutEffect(() => () => {
        const diff = view.current;
        const models = diff?.getModel();
        diff?.setModel(null);
        models?.original.dispose();
        models?.modified.dispose();
        view.current = null;
    }, []);
    const [hover, setHover] = useState<{ change: editor.ILineChange; top: number }>();
    useLayoutEffect(() => { setHover(undefined); }, [file]);
    const decide = async (reject: boolean, change?: editor.ILineChange) => {
        const before = file.reviewBase;
        if (busy || before === undefined) return;
        setBusy(true);
        const current = () => {
            const state = useProjectStore.getState();
            const project = state.projects[projectId];
            return state.activeProjectId === projectId && project?.rootPath === root &&
                project.activeFilePath === path && project.files[path] === file && !file.isModified;
        };
        try {
            await waitForWorkspaceWrites(root);
            if (!current()) { toast.error('The active file changed. Review again.'); return; }
            const disk = await readFileFromDisk(root, path);
            if (!current()) { toast.error('The active file changed. Review again.'); return; }
            if (disk !== file.content) {
                toast.error('File changed again. Review the latest version.');
                await useProjectStore.getState().loadFileContentFromDisk(path);
                return;
            }
            if (change && !view.current?.getLineChanges()?.some(c =>
                c.originalStartLineNumber === change.originalStartLineNumber && c.originalEndLineNumber === change.originalEndLineNumber &&
                c.modifiedStartLineNumber === change.modifiedStartLineNumber && c.modifiedEndLineNumber === change.modifiedEndLineNumber)) {
                setHover(undefined);
                toast.error('The comparison changed. Select the block again.');
                return;
            }
            const content = reject ? (change ? applyBlock(before, disk, change, true) : before) : disk;
            const baseline = reject ? before : (change ? applyBlock(before, disk, change, false) : disk);
            if (reject && !await syncFileToDisk(root, path, content)) {
                throw new Error('Could not restore the previous version.');
            }
            const backup = rejectedBlocks.get(file) ?? (reject && !restoring ? disk : undefined);
            useProjectStore.setState(state => {
                const project = state.projects[projectId];
                if (project?.rootPath !== root || project.files[path] !== file) return state;
                const next = { ...file, content,
                    reviewBase: baseline === content ? undefined : baseline, rejectedVersion: baseline === content ? backup : undefined };
                if (backup !== undefined && baseline !== content) rejectedBlocks.set(next, backup);
                return { projects: { ...state.projects, [projectId]: { ...project,
                    files: { ...project.files, [path]: next } } } };
            });
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Could not review file.');
        } finally { setBusy(false); }
    };
    function actions(change?: editor.ILineChange) {
        const no = restoring ? 'Restore' : change ? 'Reject block' : 'Reject all';
        const yes = restoring ? 'Keep current' : change ? 'Accept block' : 'Accept all';
        return <div className="review-actions" role="group" aria-label={change ? 'Block changes' : 'File changes'}>
            <Button variant="bare" disabled={busy} aria-label={no} title={no} onClick={() => decide(true, change)}>
                <Lucide.X size={16} strokeWidth={2.25} aria-hidden />{!change && no}
            </Button>
            <Button variant="bare" disabled={busy} aria-label={yes} title={yes} onClick={() => decide(false, change)}>
                <Lucide.Check size={16} strokeWidth={2.25} aria-hidden />{!change && yes}
            </Button>
        </div>;
    }
    return <div className="flex h-full min-h-0 flex-col">
        <div className="review-head">
            <span><Lucide.ArrowLeftRight size={16} aria-hidden />{restoring ? 'Rejected → On disk' : 'Changes'}</span>
            {actions()}
        </div>
        <div className="flex-1 min-h-0 relative" onPointerLeave={() => setHover(undefined)}
            onPointerMove={event => {
                if (restoring || busy || !view.current || (event.target as Element).closest('.review-pop')) return;
                const hit = blockAt(view.current, event.clientX, event.clientY);
                const box = event.currentTarget.getBoundingClientRect();
                if (!hit) {
                    const y = event.clientY - box.top;
                    // Keep the route from the changed lines to the floating controls open.
                    if (!hover || y < hover.top - 3 || y > hover.top + 36) setHover(undefined);
                    return;
                }
                const top = hit.top - box.top;
                const at = Math.min(box.height - 36, top + Math.min(2, (hit.bottom - hit.top - 32) / 2));
                setHover(old => old?.change === hit.change && old.top === at ? old : { change: hit.change, top: at });
            }}>
            {hover && !restoring && <div className="review-pop" style={{ top: Math.max(0, hover.top) }}>{actions(hover.change)}</div>}
            <CodeEditor diff original={file.reviewBase} value={file.content} language={file.language}
                onMount={diff => {
                    view.current = diff;
                    diff.getModifiedEditor().onDidScrollChange(() => setHover(undefined));
                    diff.onDidUpdateDiff(() => setHover(undefined));
                    diff.updateOptions({ diffWordWrap: 'on', renderSideBySideInlineBreakpoint: 780, lineNumbersMinChars: 4 });
                }}
                readOnly showToolbar={false} height="100%" initialRenderSideBySide />
        </div>
    </div>;
}

export function ReopenReview({ file }: { file: ProjectFile }) {
    return <div className="flex justify-end px-2">
        <Button size="sm" onClick={() => useProjectStore.setState(state => {
            const id = state.activeProjectId;
            if (!id || state.projects[id]?.files[file.path] !== file || file.isModified) return state;
            const project = state.projects[id];
            const next = { ...file, reviewBase: file.rejectedVersion };
            return { projects: { ...state.projects, [id]: { ...project,
                files: { ...project.files, [file.path]: next } } } };
        })}>Review rejected version</Button>
    </div>;
}
