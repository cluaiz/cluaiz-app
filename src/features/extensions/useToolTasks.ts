import { useEffect } from 'react';
import { installTool, resumeToolInstall } from '../../api/engine/tools/lifecycle';
import type { ToolKind } from '../../api/engine/tools/catalog';
import { installStep, useToolInventory, useToolPackages, type ToolPackage } from './toolPackages';
import { useCatalogueTask } from './useCatalogueTask';

const resumeInstall: Parameters<typeof useCatalogueTask<Awaited<ReturnType<typeof resumeToolInstall>>>>[1] =
  (target, id, signal, observer) => {
    const split = target.indexOf(':');
    return resumeToolInstall(target.slice(0, split) as ToolKind, target.slice(split + 1), id, signal, observer);
  };
const ENGINE_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;

/** Every plugin, skill and connector, published or installed, and the one install the Engine runs. The Store's page holds it. */
export function useToolTasks() {
  const list = useToolPackages();
  const installation = useCatalogueTask('tools.install', resumeInstall);
  const changed = useToolInventory(state => state.changed);
  const busy = installation.busy || installation.cancelling;
  useEffect(() => { if (installation.result) changed(); }, [installation.result, changed]);
  /* The running install, step by step, for every card that shows it */
  const setInstall = useToolInventory(state => state.setInstall);
  const running = busy && installation.receipt ? installation.receipt.target : '';
  const { step, label } = installStep(installation.task?.stage);
  useEffect(() => { setInstall(running ? { target: running, step, label } : null); }, [running, step, label, setInstall]);
  useEffect(() => () => setInstall(null), [setInstall]);
  useEffect(() => {
    if (installation.error || (installation.receipt && !installation.busy)) installation.forget();
  }, [installation.error, installation.receipt, installation.busy]);

  const canInstall = (item: ToolPackage) => Boolean(item.tool) && item.tool!.kind !== 'extension'
    && installation.canStart && list.inventoryReady && ENGINE_ID.test(item.id);
  const install = async (item: ToolPackage) => {
    const tool = item.tool;
    if (!tool || tool.kind === 'extension' || !canInstall(item)) return;
    const target = tool.kind;
    await installation.start(`${target}:${tool.id}`, (signal, observer) => installTool(target, tool.id, signal, observer));
  };
  /** The install of one package while it runs: its step, a cancel, and the question the Engine waits on */
  const installing = (item: ToolPackage) => running && running === `${item.tool?.kind}:${item.id}`
    ? { step, label, cancel: () => void installation.cancel(), approval: installation.task?.stage === 'approval' ? installation.task.stageEvent : undefined } : undefined;
  return { ...list, installation, install, canInstall, installing };
}
export type ToolTasks = ReturnType<typeof useToolTasks>;
