import { openWorkRoute, type WorkRoute } from '../notebook/workNavigation';
import { isTasksView, rememberView, useLastView, type TasksView } from './taskNavigation';
import { TasksPage } from './TasksPage';

/** The page of all tasks. `view` is what the address names, null when it names none. */
export function TasksPlace({ view, onView }: { view: string | null; onView: (view: TasksView) => void }) {
    const last = useLastView();
    return <TasksPage view={isTasksView(view) ? view : last} onView={next => { rememberView(next); onView(next); }} />;
}

/** The tasks of one project, or of Personal, inside its page */
export function HomeTasks({ name, route: { viewId, projectId, trail }, onBack }: { name: string; route: WorkRoute; onBack: () => void }) {
    const last = useLastView();
    return <section aria-label={`${name} tasks`} className="flex min-h-0 flex-1 flex-col overflow-clip">
        <TasksPage home={{ projectId, name }} view={isTasksView(trail[0]) ? trail[0] : last} onBack={onBack}
            onView={next => { rememberView(next); openWorkRoute({ viewId, projectId, area: 'tasks', trail: [next] }); }} />
    </section>;
}
