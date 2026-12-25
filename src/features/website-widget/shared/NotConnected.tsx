import { Button } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Lucide } from '@cluaiz/ui/icon';
import { sampleShown } from '../data/widgetSource.ts';
import { problemOf, problemWords, type ServerProblem } from './serverProblem.ts';

const ICONS: Record<ServerProblem, typeof Lucide.Plug> = { silent: Lucide.Plug, older: Lucide.RefreshCw, 'no-right': Lucide.Lock, 'no-widget': Lucide.MessageSquare, failed: Lucide.AlertCircle };

/** In the place of a whole page (Inbox, Leads) that has nothing to show: what is wrong, and the one thing to do about it */
export function NotConnected({ what, error, noWidget = false, onAgain, onOpenInstall }: {
    /** "Chats", "Leads" */
    what: string;
    /** The server is there and could not answer. The words come from `error`, which says more. */
    failed?: boolean;
    error?: Error;
    /** The server is fine and has no widget */
    noWidget?: boolean;
    onAgain?(): void;
    /** Installation has the button that creates the widget */
    onOpenInstall?(): void;
}) {
    const problem = noWidget ? 'no-widget' : problemOf(error), { title, text } = problemWords(problem, what, error), Icon = ICONS[problem];
    return <div className="flex flex-1 items-center justify-center"><EmptyState icon={<Icon />} title={title} description={text}
        action={<div className="flex flex-wrap justify-center gap-sm">
            {noWidget ? onOpenInstall && <Button size="sm" onClick={onOpenInstall}>Create a widget</Button> : onAgain && <Button size="sm" onClick={onAgain}>Try again</Button>}
            {import.meta.env.DEV && <Button size="sm" variant="outline" onClick={() => sampleShown.set(true)}>Show sample data</Button>}</div>} /></div>;
}
