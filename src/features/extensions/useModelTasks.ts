import { useEffect, useRef, useState } from 'react';
import { modelInstallReference, type PublicModel, type PublicVariant } from '../../api/catalogue/models';
import { modelsApi } from '../../api/engine/models/models.api';
import type { ModelRegistryEntry } from '../../api/engine/models/models.types';
import { resumeModelDownload } from '../../api/engine/models/actions';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { useCatalogueTask, withoutAddress } from './useCatalogueTask';
import { downloadPercent, useModelDownloadStore } from './modelDownloadStore';

const resumeDownload: Parameters<typeof useCatalogueTask<Awaited<ReturnType<typeof resumeModelDownload>>>>[1] =
  (_target, id, signal, observer) => resumeModelDownload(id, signal, observer);

/**
 * The installed models of the connected Engine and the one model download it runs. One owner for the whole Store:
 * the page holds it, so a download keeps its progress, pause and cancel on every tab and item page.
 */
export function useModelTasks() {
  const download = useCatalogueTask('models.download', resumeDownload);
  const [installed, setInstalled] = useState<ModelRegistryEntry[]>([]);
  const [engineError, setEngineError] = useState('');
  const [installError, setInstallError] = useState('');
  const [inventoryReady, setInventoryReady] = useState(false);
  const scope = useRef(0);
  const [connection, setConnection] = useState(0);

  useEffect(() => {
    const unsubscribe = useConnectionStore.subscribe((next, previous) => {
      if (next.host !== previous.host || next.port !== previous.port || next.protocol !== previous.protocol) {
        ++scope.current;
        setInstalled([]); setInventoryReady(false); setEngineError(''); setConnection(value => value + 1);
      }
    });
    return () => { ++scope.current; unsubscribe(); };
  }, []);

  useEffect(() => {
    const controller = new AbortController(), version = scope.current;
    setInventoryReady(false);
    void modelsApi.getInstalled(controller.signal).then(value => {
      if (scope.current === version && !controller.signal.aborted) { setInstalled(value.installed); setInventoryReady(true); setEngineError(''); }
    }).catch(error => { if (!controller.signal.aborted && scope.current === version) setEngineError(String(error)); });
    return () => controller.abort();
  }, [connection]);

  /* The running download, for the model cards and the Download button */
  const downloading = download.busy && !download.result && download.receipt ? download.receipt.target : '';
  /* A resumed download shows the percent it was paused at until the Engine's first report, never 0 */
  const [resumedAt, setResumedAt] = useState<Record<string, number>>({});
  const percent = downloadPercent(download.task) ?? (downloading ? resumedAt[downloading] : undefined);
  useEffect(() => { useModelDownloadStore.getState().setDownload(downloading ? { target: downloading, percent } : null); }, [downloading, percent]);
  const installedChanged = () => { setConnection(value => value + 1); useModelDownloadStore.getState().installedChanged(); };
  /* Paused downloads of the connected Engine; downloading the same reference continues from its `.part` */
  const engineScope = useConnectionStore(state => state.getBaseUrl());
  const setPaused = useModelDownloadStore(state => state.setPaused);
  useEffect(() => { useModelDownloadStore.getState().loadPaused(engineScope); }, [engineScope]);
  /* Why the Engine refused a pause or a cancel; it says nothing any more once the download has finished */
  const refusal = useRef('');
  useEffect(() => {
    if (!download.result || !download.receipt) return;
    setPaused(download.receipt.target, undefined);
    if (refusal.current) setInstallError(now => now === refusal.current ? '' : now);
  }, [download.result, download.receipt, setPaused]);
  /** Stops the running download. False: the Engine did not, so it still runs, and the page says why */
  const stop = async (what: 'paused' | 'cancelled') => {
    setInstallError('');
    const { done, problem } = await download.cancel();
    if (problem) setInstallError(refusal.current = `The download could not be ${what}: ${withoutAddress(problem)}`);
    return done;
  };
  /** Stops the running download and keeps what arrived */
  const pause = async () => {
    if (!downloading) return;
    const target = downloading, at = percent ?? null;
    if (await stop('paused')) setPaused(target, at);
  };
  /** Deletes what a stopped download of `target` left */
  const discard = async (target: string) => {
    try { await modelsApi.discardDownload(target); setPaused(target, undefined); }
    catch (error) { setInstallError(`The partial download could not be deleted: ${error instanceof Error ? error.message : String(error)}`); }
  };
  /** Stops the running download and deletes what arrived */
  const cancel = async () => {
    if (!downloading) return;
    const target = downloading;
    if (await stop('cancelled')) await discard(target);
  };
  /* Read the installed models again whenever a download stops being tracked: with a result, and also without one
     (the Engine restarted or dropped the task, or it failed), since the model may be on disk anyway. Only a
     result used to count, so a download that ended any other way left "Installed N" at the old number. */
  const tracked = useRef(downloading);
  useEffect(() => {
    if (tracked.current && !downloading) installedChanged();
    tracked.current = downloading;
  }, [downloading]);
  /* The Download button is the only progress shown: an ended download is forgotten, a failed one says why */
  useEffect(() => {
    if (download.busy || download.cancelling) return;
    const failed = download.error || (download.task?.status === 'failed' ? download.task.status_message || 'the Engine stopped it' : '');
    if (failed) setInstallError(`Download failed: ${failed}`);
    if (download.receipt || download.error) download.forget();
  }, [download.busy, download.cancelling, download.error, download.receipt, download.task?.status]);

  /** Downloads a reference; a paused one continues from what arrived */
  const start = async (reference: string) => {
    setInstallError('');
    if (!inventoryReady) { setInstallError('Connect to your Engine before downloading a package.'); return; }
    try {
      const at = useModelDownloadStore.getState().paused[reference];
      if (typeof at === 'number') setResumedAt(previous => ({ ...previous, [reference]: at }));
      setPaused(reference, undefined);
      await download.start(reference, (signal, observer) => modelsApi.downloadModel({ model_id: reference }, signal, observer));
    } catch (error) { setInstallError(error instanceof Error ? error.message : String(error)); }
  };
  const install = async (model: PublicModel, variant: PublicVariant) => {
    try { await start(modelInstallReference(model, variant)); }
    catch (error) { setInstallError(error instanceof Error ? error.message : String(error)); }
  };
  const uninstall = async (entry: ModelRegistryEntry) => {
    setInstallError('');
    try { await modelsApi.deleteModel(entry.id); installedChanged(); }
    catch (error) { setInstallError(error instanceof Error ? error.message : String(error)); }
  };

  return {
    installed, inventoryReady, installError, dismissError: () => setInstallError(''), busy: download.busy || download.cancelling, canStart: download.canStart,
    /** Why the installed models are unknown, without the Engine's internal address */
    engineError: withoutAddress(engineError),
    retry: () => setConnection(value => value + 1),
    target: download.receipt?.target, downloading, percent, start, install, uninstall, pause, cancel, discard,
  };
}
export type ModelTasks = ReturnType<typeof useModelTasks>;
