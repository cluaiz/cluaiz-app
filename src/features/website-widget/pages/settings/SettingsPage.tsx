import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { EmptyState } from '@cluaiz/ui/feedback';
import { MessageSquare } from '@cluaiz/ui/icon/lucide';
import { PageBar } from '@cluaiz/ui/layout';
import { Tabs } from '@cluaiz/ui/navigation';
import type { WidgetSource } from '../../data/source.ts';
import type { WidgetServerView } from '../../server/useWidgetServer';
import { AskAi } from '../../shared/AskAi';
import { NotConnected } from '../../shared/NotConnected';
import type { SavedReply } from '../../studio/types';
import type { StudioTabId } from '../../widgetNavStore';
import { useSource } from '../inbox/useInbox.ts';
import { AlertsTab } from './AlertsTab';
import { GeneralTab, StudioLinks } from './GeneralTab';
import { KeepGroup, PeopleGroup } from './PrivacyTab';
import { BlockedGroup, LimitsGroup } from './ProtectionTab';
import { RepliesTab } from './RepliesTab';
import { WaitingRows } from './SettingParts';
import { serverHost, useSampleHost, type SettingsHost } from './settingsHost.ts';

const TABS = [{ id: 'general', label: 'General' }, { id: 'alerts', label: 'Alerts' }, { id: 'replies', label: 'Replies and labels' }, { id: 'privacy', label: 'Privacy' }, { id: 'protection', label: 'Protection' }] as const;
type TabId = typeof TABS[number]['id'];

export interface SettingsPageProps {
    server: WidgetServerView;
    userId: string;
    /** Owner or admin of the organization: the server takes these settings from nobody else */
    admin: boolean;
    readOnly: boolean;
    replies: readonly SavedReply[];
    onSaveReplies(next: SavedReply[]): void;
    onOpenStudio(tab: StudioTabId): void;
    /** Where the level of the website numbers is chosen */
    onOpenLevel(): void;
    onOpenBlocked(): void;
    /** Which of several widgets, or which of two versions */
    notice: ReactNode;
}

export function SettingsPage(props: SettingsPageProps) {
    const source = useSource(), [tab, setTab] = useState<TabId>('general');
    return <>
        <PageBar title="Settings" actions={<>{source?.sample && <Badge size="sm" tone="warning">Sample data</Badge>}<AskAi /></>} />
        <div className="shrink-0 border-b border-[var(--border-color)] px-md"><Tabs aria-label="Settings" variant="underline" size="md" className="border-b-0" value={tab} onChange={setTab} items={TABS} /></div>
        {source && <Body key={source.sample ? 'sample' : 'server'} {...props} source={source} tab={tab} />}
    </>;
}

function Body({ server, userId, admin, readOnly, replies, onSaveReplies, onOpenStudio, onOpenLevel, onOpenBlocked, notice, source, tab }: SettingsPageProps & { source: WidgetSource; tab: TabId }) {
    const sample = useSampleHost(), host = source.sample ? sample : serverHost(server), { phase, error } = server.state;
    /** These need a widget on the server; the rest of a tab works without one */
    const withWidget = (draw: (host: SettingsHost) => ReactNode): ReactNode => {
        if (host) return draw(host);
        if (!source.sample && phase === 'checking') return <div className="mb-xl"><WaitingRows /></div>;
        if (!source.sample && phase === 'problem') return <div className="mb-xl flex py-xl"><NotConnected what="Settings" error={error as Error} onAgain={server.again} /></div>;
        // With several widgets the notice above asks for one
        return !source.sample && phase === 'ready' ? null : <div className="mb-xl py-xl"><EmptyState icon={<MessageSquare />} title="No widget on the server" description="These settings belong to a widget. Create one first."
            action={<Button size="sm" onClick={() => onOpenStudio('install')}>Create a widget</Button>} /></div>;
    };
    const top = useTop(tab);
    return <div ref={top} className="min-h-0 flex-1 overflow-y-auto"><div className="mx-auto max-w-3xl p-lg">
        {!source.sample && tab !== 'alerts' && tab !== 'replies' && <div className="mb-lg empty:hidden">{notice}</div>}
        {tab === 'general' && (withWidget(found => <GeneralTab host={found} admin={admin} onOpenStudio={onOpenStudio} />))}
        {tab === 'general' && !host && <StudioLinks onOpen={onOpenStudio} />}
        {tab === 'alerts' && <AlertsTab userId={userId} viewer={readOnly} />}
        {tab === 'replies' && <RepliesTab source={source} replies={replies} readOnly={readOnly} onSaveReplies={onSaveReplies} />}
        {tab === 'privacy' && <>{withWidget(found => <KeepGroup host={found} source={source} admin={admin} onOpenLevel={onOpenLevel} />)}
            {/* The chats and leads of a widget that was deleted are still there */}
            {(source.sample || phase !== 'problem') && <PeopleGroup source={source} admin={admin} />}</>}
        {tab === 'protection' && <>{withWidget(found => <LimitsGroup host={found} admin={admin} />)}
            {(source.sample || phase !== 'problem') && <BlockedGroup source={source} onOpen={onOpenBlocked} />}</>}
    </div></div>;
}

/** Another tab begins at its top */
function useTop(tab: TabId) {
    const [box, setBox] = useState<HTMLDivElement | null>(null);
    useEffect(() => { if (box) box.scrollTop = 0; }, [box, tab]);
    return setBox;
}
