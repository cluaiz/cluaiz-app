import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { pushViewRoute } from '../../core/router';
import { showPage, useLayoutStore } from '../../store/ui/useLayoutStore';
import { openWorkRoute, tasksView } from '../notebook/workNavigation';

/** The three ways to look at the tasks */
export type TasksView = 'today' | 'list' | 'calendar';
export const TASKS_VIEWS: TasksView[] = ['today', 'list', 'calendar'];

/** The task a notification or a card in a chat points to: the page opens it in place */
export const useTaskFocus = create<{ id: string | null }>(() => ({ id: null }));

const KEY = 'cluaiz_tasks_view';
const heard = new Set<() => void>();
const read = (): TasksView => { try { const kept = localStorage.getItem(KEY) as TasksView; return TASKS_VIEWS.includes(kept) ? kept : 'today'; } catch { return 'today'; } };
/** The view used last, for an address that names none */
export const useLastView = (): TasksView => useSyncExternalStore(change => { heard.add(change); return () => heard.delete(change); }, read, () => 'today');
export function rememberView(view: TasksView): void {
    try { localStorage.setItem(KEY, view); } catch { /* the page still shows it */ }
    for (const change of heard) change();
}
export const isTasksView = (view: string | null | undefined): view is TasksView => TASKS_VIEWS.includes(view as TasksView);

/** Leads to the Tasks page from anywhere; with a task it is opened there. The List has every open task, so that is where one is found. */
export function openTasks(id?: string): void {
    const { settingsOpen, setActiveView } = useLayoutStore.getState();
    if (settingsOpen) document.dispatchEvent(new CustomEvent('close-settings'));
    setActiveView('notebook');
    pushViewRoute('notebook');
    openWorkRoute({ viewId: tasksView(id ? 'list' : 'today') });
    useTaskFocus.setState({ id: id ?? null });
    showPage();
}
