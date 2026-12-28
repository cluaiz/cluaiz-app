import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Document } from 'yaml';
import { errorMessage } from '../../../api/client/errors';
import { agreed, permissionsAsked, yesTo, type EditorFlows, type FlowFormat, type FlowProblem, type FlowSummary,
    type PermissionsAsked, type PermissionsYes } from '../../../api/engine/automation';
import { toast } from '@cluaiz/ui/feedback';
import { editFlow, readFlow } from '../model/flowDoc';

const VALIDATE_MS = 500;
const HISTORY = 100;
/** Edits of the same place this close together are one undo step (typing in a field) */
const MERGE_MS = 1_000;

const starter = (version: string) =>
    `automation: ${version}\nname: new-automation\non:\n  - manual: {}\nsteps:\n  - id: first\n    set: { started: true }\n`;

interface History { past: string[]; future: string[]; mark: string; at: number }

/**
 * One flow file being edited: its text (the single truth the canvas, the forms and the YAML view all change),
 * undo and redo, the Engine's checks as you go, and saving with the owner's confirmation of what it may do.
 */
/** `api`: the calls in the project the editor was opened in (`flowsIn`) */
export function useFlowDocument(target: FlowSummary | undefined, api: EditorFlows) {
    const [text, setText] = useState<string | null>(null);
    const [saved, setSaved] = useState<string | null>(null);
    const [format, setFormat] = useState<FlowFormat>(target?.format === 'json' ? 'json' : 'yaml');
    const [summary, setSummary] = useState<FlowSummary | undefined>(target);
    const [problems, setProblems] = useState<FlowProblem[]>([]);
    const [checking, setChecking] = useState(false);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [confirming, setConfirming] = useState<PermissionsAsked | null>(null);
    /** What the permissions asked for go on to: the save, or turning the automation on */
    const after = useRef<'save' | 'enable'>('save');
    const [turning, setTurning] = useState(false);
    const history = useRef<History>({ past: [], future: [], mark: '', at: 0 });
    const latest = useRef<string | null>(null);
    const put = useCallback((value: string) => { latest.current = value; setText(value); }, []);

    useEffect(() => {
        const controller = new AbortController();
        const read = target
            ? api.get({ name: target.name }, controller.signal).then(file => { setFormat(file.format); return file.text; })
            : api.schemaVersion(controller.signal).then(starter);
        read.then(value => { put(value); setSaved(target ? value : null); history.current = { past: [], future: [], mark: '', at: 0 }; })
            .catch(reason => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
        return () => controller.abort();
    }, [target, put, api]);

    /** Takes the file as it is on disk now (a chat changed it), as one undo step. Nothing while there are unsaved changes here */
    const kept = useRef(saved);
    kept.current = saved;
    const reread = useCallback(async () => {
        const name = summary?.name;
        if (!name || kept.current === null || latest.current !== kept.current) return;
        const file = await api.get({ name }).catch(() => null);
        if (!file || latest.current !== kept.current || file.text === latest.current) return;
        const h = history.current;
        h.past = [...h.past.slice(-HISTORY + 1), latest.current]; h.future = []; h.mark = '';
        setFormat(file.format); put(file.text); setSaved(file.text);
    }, [summary?.name, api, put]);

    const parsed = useMemo(() => text === null ? { value: null, error: '' } : readFlow(text), [text]);

    useEffect(() => {
        if (text === null || parsed.error) { setProblems([]); return; }
        const controller = new AbortController();
        const timer = setTimeout(() => {
            setChecking(true);
            api.validate({ text, format }, controller.signal)
                .then(result => setProblems(result.problems))
                .catch(reason => { if (!controller.signal.aborted) setProblems([{ severity: 'error', code: 'unchecked', path: '', message: errorMessage(reason) }]); })
                .finally(() => { if (!controller.signal.aborted) setChecking(false); });
        }, VALIDATE_MS);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [text, format, parsed.error, api]);

    /** Puts new text in, as one undo step (or merged into the last one when `mark` is the same place, typed just now) */
    const replace = useCallback((next: string, mark = '') => {
        const current = latest.current;
        if (current === null || current === next) return;
        const h = history.current, now = Date.now();
        if (!(mark && mark === h.mark && now - h.at < MERGE_MS)) h.past = [...h.past.slice(-HISTORY + 1), current];
        h.future = []; h.mark = mark; h.at = now;
        put(next);
    }, [put]);

    /** One change through the file's own structure; a file that does not parse is left for the YAML view to fix */
    const change = useCallback((edit: (doc: Document) => void, mark = '') => {
        if (latest.current === null) return;
        try { replace(editFlow(latest.current, format, edit), mark); } catch (reason) { toast.error(errorMessage(reason)); }
    }, [format, replace]);

    const step = useCallback((from: 'past' | 'future') => {
        const h = history.current;
        const to = from === 'past' ? 'future' : 'past';
        const value = h[from][h[from].length - 1];
        if (value === undefined || latest.current === null) return;
        h[from] = h[from].slice(0, -1);
        h[to] = [...h[to], latest.current];
        h.mark = '';
        put(value);
    }, [put]);

    const save = useCallback(async (yes: PermissionsYes = false) => {
        if (text === null) return null;
        setSaving(true);
        try {
            const result = await api.save({ text, format, overwrite: Boolean(saved !== null), ...(summary && { enable: summary.enabled }),
                ...agreed(yes) });
            // The Engine writes the confirmed permissions into the file: the canvas goes on with the file as it is now, or
            // it would keep asking for them. Text typed during the save stays, and the next save merges them again.
            const written = await api.get({ name: result.name }).then(file => file.text).catch(() => text);
            if (latest.current === text) { put(written); setSaved(written); } else setSaved(text);
            setSummary(result);
            toast.success(`${result.name} saved`);
            return result;
        } catch (reason) {
            const asked = permissionsAsked(reason, yes);
            if (asked) { after.current = 'save'; setConfirming(asked); } else toast.error(errorMessage(reason));
            return null;
        } finally { setSaving(false); }
    }, [text, format, saved, summary, put, api]);

    /** On or off from the editor, as the list's switch: the Engine turns on the saved file, and a later save keeps it so */
    const turn = useCallback(async (on: boolean, yes: PermissionsYes = false) => {
        if (!summary) return null;
        setTurning(true);
        try {
            const result = on ? await api.enable(summary, yes) : await api.disable(summary);
            setSummary(result);
            toast.success(`${result.name} ${on ? 'enabled' : 'disabled'}`);
            return result;
        } catch (reason) {
            const asked = on ? permissionsAsked(reason, yes) : null;
            if (asked) { after.current = 'enable'; setConfirming(asked); } else toast.error(errorMessage(reason));
            return null;
        } finally { setTurning(false); }
    }, [summary, api]);

    return {
        text, format, summary, value: parsed.value, parseError: parsed.error, error,
        problems, checking, saving, confirming, dirty: text !== null && text !== saved, isNew: saved === null && !target,
        canUndo: history.current.past.length > 0, canRedo: history.current.future.length > 0,
        reread, replace, change, undo: () => step('past'), redo: () => step('future'), save, turn, turning,
        /** The confirm dialog's button: what it goes on to */
        confirmLabel: after.current === 'enable' ? 'Confirm and turn on' : 'Confirm and save',
        confirm: () => { const yes = confirming ? yesTo(confirming) : true; setConfirming(null); void (after.current === 'enable' ? turn(true, yes) : save(yes)); }, cancelConfirm: () => setConfirming(null),
    };
}

export type FlowDocument = ReturnType<typeof useFlowDocument>;
