import { toast } from '@cluaiz/ui/feedback';
import { CepError } from '../../api/client/cep';
import { dueReminder, todosApi, type DueReminder } from '../../api/engine/todos/todos.api';
import { soundManager } from '../../services/sound/soundManager';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { useSystemEventsStore } from '../../store/engine/useSystemEventsStore';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { openHistory } from '../automation/chat/agentsChats';
import { appOutOfSight, notifyWaiting } from '../chat/approvals';
import { useProfileAccess } from '../profile/ProfileAccessState';
import { missedWords, namesOf, reminderWords } from './alertWords';
import { clockOf } from './days';
import { spanWords } from './remind';
import { completeDay, snooze } from './taskActions';
import { openTasks } from './taskNavigation';
import { questionRows, runRow } from './taskRows';
import { isQuiet, useTaskSettings } from './taskSettings';
import { refreshTasks, useTasksStore } from './tasksStore';

const MESSAGE = 'cluaiz-task';
/** More reminders than this at one moment are one message */
const APART = 3;
/** An automation that fails again replaces its own message, and a reminder the earlier one of its task */
const shown = new Map<string, string>();
function put(key: string, show: () => string): void {
    const before = shown.get(key);
    if (before) toast.dismiss(before);
    shown.set(key, show());
}
/** Closes the open reminder toast of a task once it is done, snoozed or deleted */
export function dismissTaskAlert(id: string): void {
    const key = `todo:${id}`, toastId = shown.get(key);
    if (toastId) { toast.dismiss(toastId); shown.delete(key); }
}

interface Notice { key: string; title: string; text: string; open: () => void; actions?: { action: string; title: string }[]; data?: Record<string, unknown> }
/** Sound, and the notification of the system when the App is not in front. In quiet hours neither: the message still stands in the App. */
function tell({ key, title, text, open, actions, data }: Notice): void {
    const settings = useTaskSettings.getState();
    if (isQuiet(settings, clockOf(new Date().toISOString()))) return;
    if (settings.sound) soundManager.playAlert(settings.soundId);
    void notifyWaiting({ tag: key, title, body: text, actions, message: { type: MESSAGE, ...data }, onOpen: open });
}

function remind(due: DueReminder[]): void {
    const now = Date.now(), minutes = useTaskSettings.getState().snooze;
    if (due.length > APART) {
        const title = `${due.length} tasks are due`, text = namesOf(due.map(one => one.title)), open = () => openTasks();
        put('due', () => toast.info(text, { title, duration: 0, action: { label: 'Open', onClick: open } }));
        return tell({ key: 'due', title, text, open });
    }
    for (const one of due) {
        const text = reminderWords(one, now), key = `todo:${one.id}`;
        put(key, () => toast.info(text, { title: one.title, duration: 0, action: { label: 'Done', onClick: () => void completeDay(one.id, one.title, one.day) }, cancel: { label: `In ${spanWords(minutes)}`, onClick: () => void snooze(one.id, one.day, minutes) } }));
        tell({ key, title: one.title, text, open: () => openTasks(one.id), data: { id: one.id, day: one.day, title: one.title }, actions: [{ action: 'done', title: 'Done' }, { action: 'snooze', title: `In ${spanWords(minutes)}` }] });
    }
}

/** The buttons of a notification of the system, which come back through the service worker */
function pressed(event: MessageEvent): void {
    const data = event.data as { type?: string; action?: string; id?: string; day?: string | null; title?: string; flow?: { name: string; home: string | null } } | null;
    if (data?.type !== MESSAGE) return;
    const { action, id, day = null, title = '', flow } = data;
    if (id) { const toastId = shown.get(`todo:${id}`); if (toastId) toast.dismiss(toastId); }
    if (id && action === 'done') void completeDay(id, title, day);
    else if (id && action === 'snooze') void snooze(id, day, useTaskSettings.getState().snooze);
    else { window.focus(); if (flow) void openHistory(flow); else openTasks(id); }
}

/** The page of the automations shows by itself what happens there */
const looksAtAutomations = () => useLayoutStore.getState().activeView === 'automation' && !appOutOfSight();
async function runEnded(runId: string, failed: boolean): Promise<void> {
    if (looksAtAutomations()) return;
    await refreshTasks(['flows', 'runs']);
    const { runs, places } = useTasksStore.getState(), run = runs.find(one => one.run_id === runId);
    // Not in the list: a run of somebody else
    if (!run) return;
    const { flow, text = '' } = runRow(run, places), open = () => void openHistory(flow!), title = `${run.automation} ${failed ? 'failed' : 'worked'}`, key = `flow:${flow!.home}/${flow!.name}`;
    put(key, () => (failed ? toast.error : toast.success)(text || title, { ...(text && { title }), duration: failed ? 0 : undefined, action: { label: 'Open', variant: 'secondary', onClick: open } }));
    tell({ key, title, text, open, data: { flow } });
}
/** A question of a chat is announced by the chat itself; here are those of automations and agents */
async function asked(id: string): Promise<void> {
    await refreshTasks(['flows', 'questions', 'runs', 'jobs']);
    const row = questionRows(useTasksStore.getState()).find(one => one.question?.id === id);
    if (!row || !(row.flow || row.job)) return;
    const title = row.title, text = row.flow ? `Asked by ${row.flow.name}` : row.text ?? '', open = () => openTasks(), key = `ask:${id}`;
    put(key, () => toast.warning(text || title, { ...(text && { title }), duration: 0, action: { label: 'Open', onClick: open } }));
    tell({ key, title, text, open });
}

/** Shows once what came due while nobody listened, then says so to the Engine */
async function showMissed(gone: () => boolean): Promise<void> {
    if (!await todosApi.available() || gone()) return;
    const missed = await todosApi.missed();
    if (!missed.length || gone()) return;
    const { title, text } = missedWords(missed, Date.now()), open = () => openTasks(missed.length === 1 ? missed[0].id : undefined);
    put('missed', () => toast.warning(text, { title, duration: 0, action: { label: 'Open', onClick: open } }));
    tell({ key: 'missed', title, text, open });
    await todosApi.missedSeen(missed.map(one => one.id));
}

/** Reminders, and what the automations and agents want to say, on every page of the App. Runs as long as the App does. */
export function startTaskAlerts(): () => void {
    let ended = false, round = 0, retry: ReturnType<typeof setTimeout> | undefined;
    const lookMissed = (wait = 5_000) => {
        const mine = ++round;
        clearTimeout(retry);
        showMissed(() => ended || mine !== round).catch(error => {
            // An answer that says no is final; an Engine that is not there yet is asked again
            if (!ended && mine === round && !(error instanceof CepError)) retry = setTimeout(() => lookMissed(Math.min(60_000, wait * 2)), wait);
        });
    };
    const events = useSystemEventsStore.subscribe((now, before) => {
        if ((before.lost && !now.lost) || now.restarted !== before.restarted) lookMissed();
        if (now.taskEvents === before.taskEvents) return;
        const settings = useTaskSettings.getState(), due = now.taskEvents.filter(event => event.name === 'todo.due').map(event => dueReminder(event.data)).filter(one => one !== null);
        if (due.length) remind(due);
        for (const { name, data } of now.taskEvents) {
            if (name === 'todo.missed') lookMissed();
            if (name === 'todo.deleted' && typeof data.id === 'string') dismissTaskAlert(data.id);
            if (name === 'todo.changed' && typeof data.id === 'string' && shown.has(`todo:${data.id}`)) {
                const id = data.id;
                void todosApi.get(id).then(todo => { if (todo.done_at) dismissTaskAlert(id); }, () => { /* leave as shown */ });
            }
            if (name === 'approval.decided' && typeof data.approval_id === 'string') { const known = shown.get(`ask:${data.approval_id}`); if (known) toast.dismiss(known); }
            if (name === 'automation.failed' && settings.tellFailed && typeof data.run_id === 'string') void runEnded(data.run_id, true);
            if (name === 'automation.finished' && settings.tellFinished && typeof data.run_id === 'string') void runEnded(data.run_id, false);
            if (name === 'approval.requested' && settings.tellWaiting && typeof data.approval_id === 'string') void asked(data.approval_id);
        }
    });
    // Another Engine or another person has other tasks
    const engine = useConnectionStore.subscribe((now, before) => { if (now.host !== before.host || now.port !== before.port || now.protocol !== before.protocol) lookMissed(); });
    const person = useProfileAccess.subscribe((now, before) => { if (now.credentialEpoch !== before.credentialEpoch) lookMissed(); });
    const worker = typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? navigator.serviceWorker : undefined;
    worker?.addEventListener('message', pressed);
    lookMissed();
    return () => { ended = true; clearTimeout(retry); events(); engine(); person(); worker?.removeEventListener('message', pressed); };
}
