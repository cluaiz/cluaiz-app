import { useMemo, useState } from 'react';
import { Button, HoldButton } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { ChevronRight } from '@cluaiz/ui/icon/lucide';
import { Dialog } from '@cluaiz/ui/overlay';
import { Dropdown } from '@cluaiz/ui/select';
import type { StudioTabId } from '../../widgetNavStore';
import { Group, Row, useSave } from './SettingParts';
import { ONLY_ADMINS, type SettingsHost } from './settingsHost.ts';
import { changes, readSettings, zoneChoices } from './settingsShape.ts';

const IN_STUDIO: readonly { tab: StudioTabId; text: string }[] = [
    { tab: 'launcher', text: 'Look of the button and the window' }, { tab: 'behavior', text: 'Office hours, handing over to a person, back to the AI' }, { tab: 'install', text: 'Code for the website, allowed websites' },
];

export function StudioLinks({ onOpen }: { onOpen(tab: StudioTabId): void }) {
    return <Group title="Set in Widget Studio" says="What visitors see and how the AI answers is in one place only.">
        {IN_STUDIO.map(({ tab, text }) => <Row key={tab} title={text}><Button size="sm" variant="ghost" aria-label={`Open: ${text}`} onClick={() => onOpen(tab)}>Open<ChevronRight size={14} aria-hidden="true" /></Button></Row>)}
    </Group>;
}

export function GeneralTab({ host, admin, onOpenStudio }: { host: SettingsHost; admin: boolean; onOpenStudio(tab: StudioTabId): void }) {
    const { paused, zone } = readSettings(host.config), { save, busy } = useSave(), [asking, setAsking] = useState(false);
    const zones = useMemo(() => zoneChoices(zone), [zone]), off = admin ? undefined : ONLY_ADMINS;
    return <>
        <Group title="This widget" off={off}>
            <Row title={<span className="flex flex-wrap items-center gap-sm">On the website<Badge size="sm" tone={paused ? 'neutral' : 'success'} dot>{paused ? 'Paused' : 'Live'}</Badge></span>}
                says={paused ? 'Visitors read that the chat is not available right now. Your chats and leads stay here.' : 'Visitors can write.'}>
                <Button size="sm" variant="outline" disabled={!admin || busy.has('paused')} onClick={() => void save('paused', () => host.save(changes.paused(!paused), !paused), paused ? 'Live again' : 'Paused')}>{paused ? 'Go live' : 'Pause'}</Button></Row>
            <Row wide title="Time zone" says="A day in Analytics begins at midnight here: pages, sources, devices and places.">
                <Dropdown aria-label="Time zone" trigger="field" size="sm" select="single" searchable className="w-56 max-w-full" disabled={!admin || busy.has('zone')} value={zone} options={zones}
                    onChange={next => { if (next && next !== zone) void save('zone', () => host.save(changes.zone(next))); }} /></Row>
        </Group>
        <StudioLinks onOpen={onOpenStudio} />
        <Group title="Remove" off={off}>
            <Row title="Delete this widget" says="Visitors cannot write any more. Its chats and leads stay in the App."><Button size="sm" variant="destructive" disabled={!admin || busy.has('delete')} onClick={() => setAsking(true)}>Delete</Button></Row>
        </Group>
        <Dialog open={asking} onClose={() => setAsking(false)} size="sm" tone="danger" title={`Delete ${host.name}?`} actions={[{ label: 'Cancel', variant: 'outline', onClick: () => setAsking(false) }]}
            footer={<HoldButton tone="danger" onHold={() => { setAsking(false); void save('delete', host.remove, 'The widget is deleted'); }}>Hold to delete</HoldButton>}>
            <ul className="m-0 space-y-sm pl-lg text-sm text-[var(--text-secondary)]">
                <li>The server deletes the widget with its look, texts and limits, for your whole team.</li>
                <li>The chat on your website stops at once. Take its code out of the website too, or the button stays there.</li>
                <li>Chats stay until their time in Privacy is over. Leads stay.</li>
                <li>The design on this computer stays, so you can create the widget again.</li>
            </ul></Dialog>
    </>;
}
