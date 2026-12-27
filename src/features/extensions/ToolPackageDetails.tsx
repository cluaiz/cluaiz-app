import { useState, type ReactNode } from 'react';
import type { RegistryKind } from '../../api/catalogue/tools';
import { Card, CardContent, CardHeader } from '@cluaiz/ui/display';
import { Tabs } from '@cluaiz/ui/navigation';
import { ToolInspectorModal, type PackageFiles, type ToolComponent } from '../settings/ToolInspectorModal';
import { DetailChips, DetailRows } from './CatalogueUI';
import type { ToolPackage } from './toolPackages';
import { FolderOpen, Info } from '@cluaiz/ui/icon';

type DetailsTab = 'details' | 'files';

const KINDS: Partial<Record<RegistryKind, string>> = { plugin: 'Plugin', skill: 'Skill', mcp: 'Connector (MCP server)', extension: 'App' };
/** Build names as people say them */
const BUILDS: Record<string, string> = { wasm: 'WebAssembly' };

/**
 * What a package is, in rows a new user can read: only facts the package states, empty rows left out
 * (no "Not listed"). Run mode and approvals are in Manage,
 * so they are not repeated here.
 */
function detailRows(item: ToolPackage, kind: RegistryKind, version: string): [string, ReactNode][] {
    const { details, installed } = item;
    const build = details?.build ? BUILDS[details.build] ?? details.build : '';
    const systems = (details?.os ?? []).filter(os => os !== 'wasm');
    const functions = details?.functions?.length ? details.functions : installed?.functions.map(fn => fn.name) ?? [];
    const about = [version && `Version ${version}`, details?.author && `by ${details.author}`, details?.license,
        details?.updated && `updated ${details.updated.slice(0, 10)}`].filter(Boolean).join(' · ');
    const type = [KINDS[kind], build !== 'none' && build,
        details?.build === 'wasm' && !systems.length && 'runs on any system'].filter(Boolean).join(' · ');
    const rows: [string, ReactNode][] = [
        ['About', about],
        ['Type', type],
        ['Package ID', <code className="font-mono text-sm">{item.id}</code>],
        ['Gives the AI', functions.length ? <DetailChips values={functions} mono /> : ''],
        ['Internet', details?.network ? `${details.network.hosts.length ? details.network.hosts.join(', ') : 'Any site'}${details.network.info ? `: ${details.network.info}` : ''}` : ''],
        ['API keys it can use', details?.env.length ? <DetailChips mono values={details.env.map(env => `${env.name}${env.need === 'required' ? '' : ' (optional)'}`)} /> : ''],
        ['Used when you ask', details?.triggers.length ? <DetailChips values={details.triggers} /> : ''],
        ['Works on', systems.join(', ')],
        ['Command', details?.command ? <code className="font-mono text-sm break-all">{details.command}</code> : ''],
    ];
    return rows;
}

/**
 * The package's details and its files in one card with two tabs, so the page stays short; the README
 * stays below the card. Files are the Engine's once installed, else the published ones.
 */
export function ToolPackageDetails({ item, kind, version, inspected, published }: {
    item: ToolPackage; kind: RegistryKind; version: string; inspected: ToolComponent; published?: PackageFiles;
}) {
    const [tab, setTab] = useState<DetailsTab>('details');
    const hasFiles = Boolean(item.installed || published);
    const rows = detailRows(item, kind, version);
    return <Card>
        <CardHeader className="pb-0">
            <Tabs<DetailsTab> variant="underline" aria-label="Package details" value={tab} onChange={setTab}
                items={[{ id: 'details', label: 'Details', icon: Info }, ...(hasFiles ? [{ id: 'files' as const, label: 'Files', icon: FolderOpen }] : [])]} />
        </CardHeader>
        <CardContent className="pt-lg">
            {tab === 'files' && hasFiles
                ? <ToolInspectorModal embedded tool={inspected} source={item.installed ? undefined : published} onClose={() => {}} />
                : <DetailRows rows={rows} />}
        </CardContent>
    </Card>;
}
