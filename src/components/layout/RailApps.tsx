import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { ActionListMenu } from '@cluaiz/ui/menu';
import { toast } from '@cluaiz/ui/feedback';
import { MoreHorizontal } from '@cluaiz/ui/icon';
import { workspaceExtensions } from '../../extensions/bundled';
import { openExtensionWorkspace, openInstalledExtensionWorkspace } from '../../extensions/navigation';
import { installedExtensions } from '../../extensions/packages/store';
import { APP_TEXT } from '../../features/store/sources/apps';
import { showPage, useLayoutStore } from '../../store/ui/useLayoutStore';
import { DockIconButton } from './SidebarButtons';
import { iconsThatFit } from './railFit';

type AppIcon = ComponentType<{ size?: number; className?: string }>;
const MENU_WIDTH = 224;
interface RailApp { id: string; name: string; view: string; icon: AppIcon; bundled: boolean }

/** The picture of an app; without one the first letter of its name, so that two such apps are not alike */
function iconOf(name: string, picture?: string): AppIcon {
    return ({ size = 20 }) => {
        const [broken, setBroken] = useState(false);
        return picture && !broken
            ? <img src={picture} alt="" draggable={false} onError={() => setBroken(true)} style={{ width: size, height: size }} className="rounded-[var(--radius-sm)] object-contain" />
            : <span aria-hidden="true" style={{ width: size, height: size, fontSize: size * .6 }} className="flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--text-secondary)] font-semibold leading-none text-[var(--bg-primary)]">{[...name.trim()][0]?.toUpperCase() ?? '?'}</span>;
    };
}

const bundled: RailApp[] = workspaceExtensions.apps().map(app => ({ id: app.id, name: APP_TEXT[app.id]?.name ?? app.name, view: app.contributes.views[0].id, icon: APP_TEXT[app.id]?.glyph ?? iconOf(app.name), bundled: true }));

/** What a package says about itself, kept by its revision: reading it checks the whole file */
const known = new Map<string, RailApp | null>();
/** The installed apps that are on, by name */
async function readInstalled(): Promise<RailApp[]> {
    const apps = await Promise.all((await installedExtensions.list()).filter(record => record.enabled).map(async record => {
        const key = `${record.id} ${record.revision}`;
        if (!known.has(key)) {
            const contract = (await installedExtensions.read(record.id).catch(() => null))?.document.contract, view = contract?.contributes.views[0];
            // A damaged package cannot be opened, so it gets no button; the Store shows it
            known.set(key, contract && view ? { id: record.id, name: record.name, view: view.id, icon: iconOf(record.name, contract.icon), bundled: false } : null);
        }
        return known.get(key)!;
    }));
    return apps.filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
}

/** The apps in the rail: those of the App itself, then the installed ones; what does not fit is behind the dots */
export function RailApps({ onOpened }: { onOpened: () => void }) {
    const [installed, setInstalled] = useState<RailApp[]>([]);
    const [room, setRoom] = useState(1), [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
    const box = useRef<HTMLDivElement>(null), onRight = useLayoutStore(state => state.sidebarPosition === 'right');
    const activeApp = useLayoutStore(state => state.activeView === 'extensions' && !state.settingsOpen ? state.activeExtension?.extensionId : undefined);
    useEffect(() => {
        let here = true;
        const read = () => void readInstalled().then(apps => { if (here) setInstalled(apps); }, () => { /* the Store says so */ });
        const stop = installedExtensions.subscribe(read);
        read();
        return () => { here = false; stop(); };
    }, []);
    const apps = useMemo(() => [...bundled, ...installed], [installed]);
    useLayoutEffect(() => {
        const element = box.current;
        if (!element) return;
        const measure = () => setRoom(iconsThatFit(element.clientHeight, apps.length));
        measure();
        const watch = new ResizeObserver(measure);
        watch.observe(element);
        return () => watch.disconnect();
    }, [apps.length]);
    const open = async (app: RailApp) => {
        try {
            const route = { extensionId: app.id, viewId: app.view };
            if (app.bundled) openExtensionWorkspace(route); else await openInstalledExtensionWorkspace(route);
            onOpened(); showPage();
        } catch { toast.error(`${app.name} could not be opened`); }
    };
    if (!apps.length) return null;
    const shown = apps.slice(0, room), hidden = apps.slice(room);
    return <div ref={box} role="group" aria-label="Apps" className="flex min-h-11 w-full flex-1 flex-col items-center justify-end gap-sm pt-sm">
        {shown.map(app => <DockIconButton key={app.id} tooltip={app.name} icon={app.icon} isActive={activeApp === app.id} onClick={() => void open(app)} />)}
        {hidden.length > 0 && <DockIconButton tooltip="More apps" icon={MoreHorizontal} isActive={hidden.some(app => app.id === activeApp)} onMouseDown={event => event.stopPropagation()}
            onClick={event => { const at = event.currentTarget.getBoundingClientRect(); setMenu(menu ? null : { x: onRight ? at.left - 8 - MENU_WIDTH : at.right + 8, y: at.top }); }} />}
        {menu && <ActionListMenu isOpen x={menu.x} y={menu.y} title="Apps" width={MENU_WIDTH} showClose={false} className="max-h-[70vh] overflow-y-auto custom-scrollbar"
            actions={hidden.map(app => ({ id: app.id, label: app.name, icon: app.icon }))} onAction={id => { const app = hidden.find(one => one.id === id); if (app) void open(app); }} onClose={() => setMenu(null)} />}
    </div>;
}
