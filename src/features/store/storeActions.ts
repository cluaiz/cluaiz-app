import { Download, KeyRound, MessageSquare, Play, RefreshCw, Settings2, ShieldAlert, type IconComponent } from '@cluaiz/ui/icon';
import { modelInstallReference, type PublicModel } from '../../api/catalogue/models';
import type { ModelRegistryEntry } from '../../api/engine/models/models.types';
import { chooseModelVariant, isModelInstalled } from '../extensions/catalogueView';
import { chatWithModel } from '../extensions/chatWithModel';
import { modelTypes, TYPE_LABELS } from '../extensions/familyFilter';
import { calculateModelHardwareScore, modelFit, TOO_LARGE } from '../extensions/hardwareRecommendation';
import { downloadRepo } from '../extensions/modelDownloadStore';
import { INSTALL_STEPS } from '../extensions/toolPackages';
import { packageKey } from './sources/packages';
import type { StorePlace } from './storePlace';
import type { StoreItem } from './storeTypes';
import type { StoreData } from './useStoreData';

/** The one main button of an item. The work behind it is the item page's own: the same download, install and chat. */
export interface StoreAction {
    label: string; icon?: IconComponent; run: () => void; disabled?: boolean;
    /** Quiet: the person has the item, nothing waits for them */
    quiet?: boolean;
    /** The full words, where the label is short */
    hint?: string;
    /** Which model of a family the button downloads, and its size */
    detail?: string;
    /** It runs now: its progress, with what can be done about it */
    busy?: { label: string; percent?: number; progressText?: string; pause?: () => void; cancel?: () => void };
}
type Go = (place: StorePlace) => void;
const size = (bytes: number) => bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GiB` : `${Math.round(bytes / 1024 ** 2)} MiB`;
export const chatAction = (entry: ModelRegistryEntry): StoreAction => ({ label: 'Chat', icon: MessageSquare, run: () => void chatWithModel(entry), hint: `Chat with ${entry.name || entry.id}` });

/** A running or paused download of one of these models */
function transfer(models: PublicModel[], { models: tasks, download, paused }: StoreData): StoreAction | undefined {
    const ours = (target: string) => models.some(model => model.repo === downloadRepo(target));
    if (download && ours(download.target)) return { label: 'Downloading', run: () => {}, busy: { label: 'Downloading', percent: download.percent, pause: () => void tasks.pause(), cancel: () => void tasks.cancel() } };
    const target = Object.keys(paused).find(ours);
    return target ? { label: `Resume${paused[target] === null ? '' : ` ${paused[target]}%`}`, icon: Play, run: () => void tasks.start(target), disabled: !tasks.inventoryReady || !tasks.canStart } : undefined;
}
function downloadOf(model: PublicModel, { models: tasks }: StoreData): StoreAction | undefined {
    const variant = chooseModelVariant(model, model.variants, undefined, tasks.installed);
    if (!variant) return;
    try { modelInstallReference(model, variant); } catch { return; }
    const detail = [model.name || model.id, variant.bytes > 0 && size(variant.bytes)].filter(Boolean).join(' · ');
    return { label: 'Download', icon: Download, run: () => void tasks.install(model, variant), disabled: !tasks.inventoryReady || !tasks.canStart,
        hint: `Download ${detail}`, detail };
}
const chats = (model: PublicModel) => { const types = modelTypes(model); return !types.length || types.some(type => type === 'chat' || type === 'vision'); };
/** An embedding or speech model does its own work and has no chat */
export const canChat = (item: StoreItem) => !item.abilities?.length || item.abilities.some(name => name === TYPE_LABELS.chat || name === TYPE_LABELS.vision);
/** The model of a family its button downloads: one to chat with where there is one, then the best fit for this computer, then the most used */
export function bestModel(models: PublicModel[], { hardware }: Pick<StoreData, 'hardware'>): PublicModel | undefined {
    const score = (model: PublicModel) => hardware ? calculateModelHardwareScore(model, hardware).score : 0;
    return models.filter(model => modelFit(model, hardware)?.label !== TOO_LARGE).sort((a, b) => Number(chats(b)) - Number(chats(a)) || score(b) - score(a) || (b.downloads ?? 0) - (a.downloads ?? 0))[0];
}

/** The model the button downloads, never one that is installed */
function bestLeft(models: PublicModel[], item: StoreItem, data: StoreData): PublicModel | undefined {
    const left = models.filter(model => !isModelInstalled(data.models.installed, model));
    return item.kind === 'model' ? item.entries?.length ? undefined : left[0] : bestModel(left, data);
}

/** What the button of an item does now; nothing for a sample or an item that only has a page */
export function actionOf(item: StoreItem, data: StoreData, go: Go): StoreAction | undefined {
    if (item.state === 'sample') return;
    const open = () => { if (item.place) go(item.place); };
    if (item.kind === 'app') return item.launch && { label: 'Open', run: item.launch };
    if (item.kind === 'provider') return item.state === 'installed' ? { label: 'Manage', icon: Settings2, run: open, quiet: true } : { label: 'Connect', icon: KeyRound, run: open };
    if (item.kind === 'model' || item.kind === 'family') {
        const models = (data.catalogue.reply?.data ?? []).filter(model => item.kind === 'model' ? model.id === item.id : model.family === item.id);
        const running = transfer(models, data);
        if (running) return running;
        const talk = models.filter(chats).map(model => model.repo), entry = item.entries?.find(found => !models.length || talk.some(repo => repo === found.huggingface_repo));
        if (entry && canChat(item)) return { ...chatAction(entry), quiet: true };
        const model = bestLeft(models, item, data), download = model && downloadOf(model, data);
        return download ?? (item.entries?.length && item.place ? { label: 'Manage', icon: Settings2, run: open, quiet: true } : undefined);
    }
    const { tools } = data, tool = tools.packages.find(entry => packageKey(entry) === item.key);
    if (!tool) return;
    const running = tools.installing(tool);
    if (running?.approval) return { label: 'Answer', icon: ShieldAlert, run: open, hint: `${item.name} asks before it installs` };
    if (running) return { label: running.label, run: () => {}, busy: { label: running.label, percent: Math.round(running.step / INSTALL_STEPS * 100), progressText: `${running.step}/${INSTALL_STEPS}`, cancel: running.cancel } };
    if (item.state === 'installed') return { label: 'Manage', icon: Settings2, run: open, quiet: true };
    return { label: item.state === 'update' ? 'Update' : 'Install', icon: item.state === 'update' ? RefreshCw : Download, run: () => void tools.install(tool), disabled: !tools.canInstall(tool) };
}
