import { Button } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { WifiOff } from '@cluaiz/ui/icon';
import { sampleShown } from '../data/widgetSource.ts';
import { problemText } from './problemText.ts';

/** In the place of a whole page (Inbox, Leads) that has nothing to show without the widget server */
export function NotConnected({ what, failed, error, onAgain, onOpenInstall }: {
    /** "Chats", "Leads" */
    what: string;
    /** The server is there and could not answer; otherwise it does not know the page yet */
    failed: boolean;
    error?: Error;
    onAgain(): void;
    onOpenInstall?(): void;
}) {
    return <div className="flex flex-1 items-center justify-center"><EmptyState icon={<WifiOff />} title={failed ? `${what} could not be read` : `${what} are not connected`}
        description={`${what} of your website come from the widget server. ${problemText(error)}`}
        action={<div className="flex flex-wrap justify-center gap-sm"><Button size="sm" onClick={onAgain}>Try again</Button>{onOpenInstall && <Button size="sm" variant="outline" onClick={onOpenInstall}>Open Installation</Button>}
            {import.meta.env.DEV && <Button size="sm" variant="outline" onClick={() => sampleShown.set(true)}>Show sample data</Button>}</div>} /></div>;
}
