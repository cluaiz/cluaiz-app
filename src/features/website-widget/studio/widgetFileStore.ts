import { fsApi } from '../../../api/engine/fs';
import type { EngineProject } from '../../../api/engine/projects/projects.api';
import { joinPath } from '../../notebook/disk/diskApi';
import { DEFAULT_STUDIO_CONFIG, mergeStudioConfig, type SavedReply, type WidgetStudioConfig } from './types';
import type { PageBlock } from '@cluaiz/page-builder';
import {
    isDataImageUrl,
    isRelativeAssetPath,
    loadWidgetAssetIntoCache,
    saveDataUrlAsAsset,
} from './widgetAssets';

export const WIDGET_SCHEMA_VERSION = 1 as const;
export const WIDGET_JSON_FILENAME = 'widget.json';

export interface WidgetJsonDocument {
    schemaVersion: typeof WIDGET_SCHEMA_VERSION;
    projectId: string;
    scriptUrl: string;
    studioConfig: WidgetStudioConfig;
    savedReplies: SavedReply[];
    updatedAt: string;
    /** The address under which websites reach the server; without one, the address the App uses */
    serverAddress?: string;
    /** The widget on the server that this draft was last the same as, to tell own edits from those of somebody else */
    server?: { id: string; stamp: number };
}

const SECRET_KEY_RE = /^(api[_-]?key|secret|client[_-]?secret|webhook[_-]?secret|token|access[_-]?token|refresh[_-]?token|password|authorization|private[_-]?key|bearer)$/i;

/** Recursively removes any secret/token/API-key field before writing or exporting widget.json. */
export function stripSecrets<T>(value: T): T {
    if (Array.isArray(value)) {
        return value.map(item => stripSecrets(item)) as unknown as T;
    }
    if (value && typeof value === 'object') {
        const out: Record<string, unknown> = {};
        for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
            if (SECRET_KEY_RE.test(key)) continue;
            out[key] = stripSecrets(val);
        }
        return out as T;
    }
    return value;
}

export function createDefaultWidgetDoc(projectId = ''): WidgetJsonDocument {
    return {
        schemaVersion: WIDGET_SCHEMA_VERSION,
        projectId,
        scriptUrl: '',
        studioConfig: structuredClone(DEFAULT_STUDIO_CONFIG),
        savedReplies: [],
        updatedAt: new Date().toISOString(),
    };
}

export function resolveWidgetBaseDir(project: EngineProject | undefined, fallbackWorkspace: string): string {
    if (project) {
        const dir = project.path || project.work_dir || project.folder;
        if (dir && dir.trim()) return dir;
    }
    return joinPath(fallbackWorkspace, 'website-widget');
}

export function widgetJsonPath(baseDir: string): string {
    return joinPath(baseDir, WIDGET_JSON_FILENAME);
}

/** Validate raw JSON text strictly before replacing live state so invalid files never break the design. */
export function parseAndValidateWidgetJson(rawText: string): WidgetJsonDocument {
    let parsed: unknown;
    try {
        parsed = JSON.parse(rawText);
    } catch {
        throw new Error('Invalid JSON file. Could not parse widget.json.');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Invalid widget file: root must be a JSON object.');
    }
    const rec = parsed as Record<string, unknown>;
    if (rec.schemaVersion !== undefined && rec.schemaVersion !== WIDGET_SCHEMA_VERSION) {
        throw new Error(`Unsupported schemaVersion (${String(rec.schemaVersion)}). Expected ${WIDGET_SCHEMA_VERSION}.`);
    }
    const rawStudio = rec.studioConfig;
    if (!rawStudio || typeof rawStudio !== 'object' || Array.isArray(rawStudio)) {
        throw new Error('Invalid widget file: missing "studioConfig" object.');
    }
    const studioRec = rawStudio as Record<string, unknown>;
    if (!studioRec.window || typeof studioRec.window !== 'object') {
        throw new Error('Invalid widget file: missing "studioConfig.window" settings.');
    }
    if (rec.savedReplies !== undefined && !Array.isArray(rec.savedReplies)) {
        throw new Error('Invalid widget file: "savedReplies" must be an array.');
    }

    const cleaned = stripSecrets(rec);
    const mergedConfig = mergeStudioConfig(cleaned.studioConfig as Partial<WidgetStudioConfig>);
    return {
        schemaVersion: WIDGET_SCHEMA_VERSION,
        projectId: typeof cleaned.projectId === 'string' ? cleaned.projectId : '',
        scriptUrl: typeof cleaned.scriptUrl === 'string' ? cleaned.scriptUrl : '',
        studioConfig: mergedConfig,
        savedReplies: Array.isArray(cleaned.savedReplies) ? (cleaned.savedReplies as SavedReply[]) : [],
        updatedAt: typeof cleaned.updatedAt === 'string' ? cleaned.updatedAt : new Date().toISOString(),
        ...(typeof cleaned.serverAddress === 'string' && cleaned.serverAddress && { serverAddress: cleaned.serverAddress }),
        ...readMark(cleaned.server),
    };
}

function readMark(raw: unknown): Pick<WidgetJsonDocument, 'server'> {
    const { id, stamp } = (raw ?? {}) as Partial<NonNullable<WidgetJsonDocument['server']>>;
    return typeof id === 'string' && typeof stamp === 'number' ? { server: { id, stamp } } : {};
}

async function extractBlockImages(baseDir: string, blocks?: PageBlock[]): Promise<boolean> {
    if (!blocks || blocks.length === 0) return false;
    let changed = false;
    for (const blk of blocks) {
        if (isDataImageUrl(blk.mediaUrl)) {
            blk.mediaUrl = await saveDataUrlAsAsset(baseDir, 'media', blk.mediaUrl);
            changed = true;
        }
        if (isDataImageUrl(blk.imageUrl)) {
            blk.imageUrl = await saveDataUrlAsAsset(baseDir, 'image', blk.imageUrl);
            changed = true;
        }
        if (blk.children && (await extractBlockImages(baseDir, blk.children))) {
            changed = true;
        }
    }
    return changed;
}

/** Ensures zero base64 blobs are ever written inside widget.json by saving them under assets/ first. */
export async function externalizeInlineImages(baseDir: string, doc: WidgetJsonDocument): Promise<WidgetJsonDocument> {
    const copy = structuredClone(doc);
    const rich = copy.studioConfig.window.rich;
    if (isDataImageUrl(rich.about.logoUrl)) {
        rich.about.logoUrl = await saveDataUrlAsAsset(baseDir, 'logo', rich.about.logoUrl);
    }
    if (Array.isArray(rich.home.banners)) {
        for (let i = 0; i < rich.home.banners.length; i++) {
            if (isDataImageUrl(rich.home.banners[i])) {
                rich.home.banners[i] = await saveDataUrlAsAsset(baseDir, 'banner', rich.home.banners[i]);
            }
        }
    }
    if (Array.isArray(rich.pages)) {
        for (const page of rich.pages) {
            await extractBlockImages(baseDir, page.blocks);
        }
    }
    return copy;
}

function collectRelativeAssets(doc: WidgetJsonDocument): string[] {
    const found = new Set<string>();
    const rich = doc.studioConfig.window.rich;
    if (isRelativeAssetPath(rich.about.logoUrl)) found.add(rich.about.logoUrl);
    for (const b of rich.home.banners ?? []) {
        if (isRelativeAssetPath(b)) found.add(b);
    }
    const walk = (blocks?: PageBlock[]) => {
        for (const blk of blocks ?? []) {
            if (isRelativeAssetPath(blk.mediaUrl)) found.add(blk.mediaUrl);
            if (isRelativeAssetPath(blk.imageUrl)) found.add(blk.imageUrl);
            if (blk.children) walk(blk.children);
        }
    };
    for (const p of rich.pages ?? []) walk(p.blocks);
    return Array.from(found);
}

export async function hydrateWidgetAssets(baseDir: string, doc: WidgetJsonDocument): Promise<void> {
    const paths = collectRelativeAssets(doc);
    await Promise.all(paths.map(rel => loadWidgetAssetIntoCache(baseDir, rel)));
}

export async function readWidgetJsonFromDisk(baseDir: string): Promise<WidgetJsonDocument | null> {
    try {
        const res = await fsApi.readFile({ path: widgetJsonPath(baseDir) });
        const doc = parseAndValidateWidgetJson(res.content);
        await hydrateWidgetAssets(baseDir, doc);
        return doc;
    } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/not found|no such file|cannot find the path|cannot find the file|os error 2\b|os error 3\b|ENOENT|does not exist|404/i.test(msg)) return null;
        throw err;
    }
}

export async function writeWidgetJsonToDisk(baseDir: string, doc: WidgetJsonDocument): Promise<WidgetJsonDocument> {
    try {
        await fsApi.createDir({ path: baseDir });
    } catch {
        /* directory may already exist */
    }
    const externalized = await externalizeInlineImages(baseDir, doc);
    const payload: WidgetJsonDocument = stripSecrets({
        ...externalized,
        schemaVersion: WIDGET_SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
    });
    const text = JSON.stringify(payload, null, 2);
    await fsApi.writeFile({ path: widgetJsonPath(baseDir), content: text });
    return payload;
}

/** A draft that is about to be replaced. Its name has the time, so no earlier copy is written over. */
export async function keepDraftCopy(baseDir: string, doc: WidgetJsonDocument): Promise<string> {
    const path = joinPath(baseDir, `widget-draft-${new Date().toISOString().replace(/[-:]/g, '').replace('.', '-')}.json`);
    await fsApi.writeFile({ path, content: serializeWidgetJson(await externalizeInlineImages(baseDir, doc)) });
    return path;
}

/** The folder without a project remembers which project the widget has, or the next start would open an old draft */
export async function rememberProject(workspace: string, projectId: string): Promise<void> {
    const dir = resolveWidgetBaseDir(undefined, workspace), doc = (await readWidgetJsonFromDisk(dir)) ?? createDefaultWidgetDoc();
    if (doc.projectId !== projectId) await writeWidgetJsonToDisk(dir, { ...doc, projectId });
}

export function serializeWidgetJson(doc: WidgetJsonDocument): string {
    return JSON.stringify(
        stripSecrets({
            ...doc,
            schemaVersion: WIDGET_SCHEMA_VERSION,
        }),
        null,
        2,
    );
}
