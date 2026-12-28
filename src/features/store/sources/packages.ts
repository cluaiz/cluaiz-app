import { Cpu, Wrench, Zap, type IconComponent } from '@cluaiz/ui/icon';
import type { RegistryDetails, RegistryKind } from '../../../api/catalogue/tools';
import { catalogueImage } from '../../extensions/catalogueView';
import { INSTALL_STEPS, type ToolPackage } from '../../extensions/toolPackages';
import { newerVersion } from '../storeSearch';
import type { StoreTab } from '../storePlace';
import type { StoreItem, StoreKind, StoreSource } from '../storeTypes';

/** The Engine's package kinds as the Store names them; app extensions come from the apps source */
const KINDS: Record<Exclude<RegistryKind, 'extension'>, { kind: StoreKind; tab: StoreTab; glyph: IconComponent; tone: StoreItem['icon']['tone'] }> = {
    plugin: { kind: 'plugin', tab: 'Plugins', glyph: Wrench, tone: 'orange' },
    skill: { kind: 'skill', tab: 'Skills', glyph: Zap, tone: 'violet' },
    mcp: { kind: 'connector', tab: 'Connectors', glyph: Cpu, tone: 'teal' },
};
export const packageKind = (item: ToolPackage) => (item.tool?.kind ?? item.installed?.category ?? '') as RegistryKind;
export const packageKey = (item: ToolPackage) => {
    const kind = packageKind(item);
    return kind === 'extension' || !KINDS[kind] ? '' : `${KINDS[kind].kind}:${item.id}`;
};

/** The two triggers that read most like a question: whole phrases before single words */
export const asksOf = (triggers: string[] = []) => [...triggers].sort((a, b) => Number(b.trim().split(/\s+/).length > 2) - Number(a.trim().split(/\s+/).length > 2)).slice(0, 2);
function usesOf({ network, env }: RegistryDetails): StoreItem['uses'] {
    const needed = env.some(entry => entry.need === 'required');
    return [network ? { kind: 'internet', text: network.hosts.length && network.hosts.length < 3 ? `Reaches ${network.hosts.join(' and ')}` : 'Uses the internet' }
        : { kind: 'nothing', text: 'No internet asked for' }, ...(env.length ? [{ kind: 'key' as const, text: needed ? 'Needs an API key' : 'API key is optional' }] : [])];
}

function packageItem(item: ToolPackage, install: { target: string; step: number; label: string } | null): StoreItem[] {
    const kind = packageKind(item);
    if (kind === 'extension' || !KINDS[kind]) return [];
    const { details, installed } = item, known = KINDS[kind], version = details?.version || installed?.version;
    return [{
        key: packageKey(item), kind: known.kind, id: item.id, name: item.name, maker: details?.author || (item.tool ? '' : 'On this computer'),
        summary: details?.description || installed?.description || '', tags: details?.tags ?? [],
        icon: { url: item.tool ? catalogueImage(details?.icon ?? '', item.tool.manifest) : undefined, glyph: known.glyph, tone: known.tone },
        preview: details?.preview, asks: asksOf(details?.triggers), uses: details && usesOf(details),
        state: !installed ? 'available' : newerVersion(details?.version, installed.version) ? 'update' : 'installed',
        stateLabel: installed && !installed.enabled ? 'Installed, off' : undefined,
        activity: install && install.target === `${kind}:${item.id}` ? `${install.label} ${install.step}/${INSTALL_STEPS}` : undefined,
        fact: installed && newerVersion(details?.version, installed.version) ? `v${installed.version} to v${version}` : version && `v${version}`, created: details?.updated,
        facets: { maker: details?.author ? [details.author] : [], topic: details?.tags ?? [], runs: !details ? [] : details.network ? ['Uses the internet'] : ['No internet asked for'] },
        place: { store: known.tab, package: item.id },
    }];
}

/** Plugins, skills and connectors: the published packages joined with what the Engine has installed */
export const packageSource: StoreSource = {
    id: 'packages',
    read: ({ tools, install }) => ({
        items: tools.packages.flatMap(item => packageItem(item, install)),
        loading: tools.catalogue.busy && !tools.catalogue.reply, retry: () => void tools.catalogue.refresh(),
        error: tools.catalogue.error && !tools.catalogue.reply ? 'The list of plugins, skills and connectors could not be loaded.' : undefined,
    }),
};
