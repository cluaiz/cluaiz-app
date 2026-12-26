import type { ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { Dropdown } from '@cluaiz/ui/select';
import { problemOf, problemWords, refusalText } from '../shared/serverProblem.ts';
import type { WidgetServerView } from './useWidgetServer';
import { lookIsMissing } from './widgetServer.ts';

export interface ServerNoticeProps {
    view: WidgetServerView;
    readOnly: boolean;
    /** The AI answers from a project, so the server takes no widget without one */
    hasProject: boolean;
    onChooseProject(): void;
    /** On Installation it always says where the widget is; elsewhere only what needs an answer */
    always?: boolean;
    /** The page writes its own settings at once, so only the design of Widget Studio is not saved */
    onSettings?: boolean;
}

/** Where the widget is and what to do next. It is the one place that offers to make it, to try again and to settle two versions. */
export function ServerNotice({ view, readOnly, hasProject, onChooseProject, always = false, onSettings = false }: ServerNoticeProps) {
    const { state, same, kept } = view, { widget, saving } = state;
    const save = (label: string) => hasProject
        ? <Button size="sm" disabled={readOnly || saving} onClick={() => void view.save()}>{saving ? 'Saving…' : label}</Button>
        : <Button size="sm" disabled={readOnly} onClick={onChooseProject}>Choose a project</Button>;
    // The bar above has the Save button of a widget that exists; one place is enough
    const barSaves = widget !== null && hasProject;
    const again = <Button size="sm" variant="outline" onClick={view.again}>Try again</Button>;

    if (state.newer) return <Notice alert title="Somebody else changed this widget" text={`${onSettings ? 'This page shows the newest settings. Your changes in Widget Studio are not saved.' : 'Your changes were not saved.'} If you open the other version, yours is kept as a copy on this computer.`}
        actions={<><Button size="sm" disabled={saving} onClick={() => void view.showTheirs()}>Open the other version</Button><Button size="sm" variant="outline" disabled={saving || readOnly} onClick={() => void view.saveMine()}>Save mine instead</Button></>} />;
    if (state.saveError) return <Notice alert title="The widget was not saved" text={refusalText(state.saveError)} actions={barSaves ? undefined : save('Try again')} />;
    if (kept) return <Notice title="You see the version from the server" text={<>This computer had a draft that was not saved there. It is kept in <code className="[overflow-wrap:anywhere]">{kept.path}</code></>}
        actions={<><Button size="sm" variant="outline" onClick={view.openKept}>Open my draft</Button><Button size="sm" variant="ghost" onClick={view.dropKept}>Keep this version</Button></>} />;
    if (state.phase === 'ready' && !widget) return <Notice title="Choose a widget" text="Your organization has more than one widget."
        actions={<Dropdown size="sm" value="" options={[{ value: '', label: 'Choose' }, ...state.widgets.map(one => ({ value: one.id, label: nameOf(one.config) ?? one.id }))]} onChange={id => { if (id) view.choose(id); }} />} />;
    if (!always || state.phase === 'checking') return null;

    if (state.phase === 'problem') {
        const { title, text } = problemWords(problemOf(state.error), 'Widgets', state.error);
        return <Notice title={title} text={`${text} What you change here is kept on this computer.`} actions={again} />;
    }
    if (!widget) return <Notice title="Your widget is not on the server yet" text={hasProject ? 'Create it, and your website can show it. The look you made here is used.' : 'First choose the project whose files give the answers. Then create the widget.'} actions={save('Create widget')} />;
    if (!same) return <Notice title="Your last changes are not saved" text="Your website shows the version that was saved before." actions={barSaves ? undefined : save('Save')} />;
    if (lookIsMissing(widget)) return <Notice title="The look is only on this computer" text="The connected server is older than the widget. It keeps the name, texts, questions, forms and websites, but not the look and the rules for the AI. Update the server, then save again." actions={again} />;
    return <Notice title="The widget is saved on your server" text="What you change in Widget Studio reaches your website when you press Save." />;
}

const nameOf = (config: Record<string, unknown>) => { const name = (config.identity as { name?: unknown } | undefined)?.name; return typeof name === 'string' ? name : undefined; };

function Notice({ title, text, actions, alert }: { title: string; text: ReactNode; actions?: ReactNode; alert?: boolean }) {
    return <Card variant="plain" padding="md" role={alert ? 'alert' : 'status'}><div className="flex flex-wrap items-center justify-between gap-md">
        <div className="min-w-0 flex-1 basis-64"><p className="m-0 text-sm font-semibold text-[var(--text-primary)]">{title}</p><p className="m-0 mt-xs text-sm text-[var(--text-secondary)] [overflow-wrap:anywhere]">{text}</p></div>
        {actions && <div className="flex flex-wrap items-center gap-sm">{actions}</div>}</div></Card>;
}
