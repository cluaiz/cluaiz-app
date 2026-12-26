import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import type { Todo } from './overviewText.ts';

/** Only what is still missing. A finished step leaves the page. */
export function SetupTodo({ steps }: { steps: Todo[] }) {
    return <Card padding="md" role="region" aria-label="Before visitors can chat"><h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">Before visitors can chat</h2>
        <ul className="m-0 flex list-none flex-col gap-md p-0">{steps.map(step => <li key={step.id} className="flex flex-wrap items-center justify-between gap-md">
            <div className="min-w-0 flex-1 basis-48"><div className="text-sm font-medium text-[var(--text-primary)]">{step.title}</div><div className="text-sm text-[var(--text-secondary)]">{step.text}</div></div>
            <Button size="sm" variant="outline" onClick={step.open}>{step.action}</Button></li>)}</ul></Card>;
}
