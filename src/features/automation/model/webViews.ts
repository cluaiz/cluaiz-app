import { AppWindow, Database, FileText, Link, Network, Send, Table } from '@cluaiz/ui/icon';
import { STEP_KINDS, type KindView } from './kinds';
import { WEB_LABELS, webNode, type WebNode } from './webNodes';

const view = (node: WebNode, icon: KindView['icon']): KindView => ({ ...STEP_KINDS.tool, label: WEB_LABELS[node], icon, tint: 'text-sky-400' });

/** How each web and data node looks in the nodes panel, on the canvas and in the node window: its own name and icon,
 * where any other tool step shows the wrench */
export const WEB_VIEWS: Record<WebNode, KindView> = {
    http: view('http', Send), page: view('page', FileText), links: view('links', Link),
    crawl: view('crawl', Network), browser: view('browser', AppWindow), sql: view('sql', Table), mongo: view('mongo', Database),
};

/** The view of a step, if it is a web and data node */
export const webViewOf = (step: unknown): KindView | null => {
    const node = step !== null && typeof step === 'object' ? webNode((step as Record<string, unknown>).tool) : null;
    return node ? WEB_VIEWS[node] : null;
};
