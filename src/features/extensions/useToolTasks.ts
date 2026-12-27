import { useEffect, useRef, useState } from 'react';
import { installTool, resumeToolInstall } from '../../api/engine/tools/lifecycle';
import type { ToolKind } from '../../api/engine/tools/catalog';
import { installStep, useToolInventory, useToolPackages, type ToolPackage } from './toolPackages';
import { useCatalogueTask, withoutAddress } from './useCatalogueTask';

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
  /* The running install, step by step, for every card that shows it */
  const setInstall = useToolInventory(state => state.setInstall);
  const running = busy && installation.receipt ? installation.receipt.target : '';
  const { step, label } = installStep(installation.task?.stage);
  useEffect(() => { setInstall(running ? { target: running, step, label } : null); }, [running, step, label, setInstall]);
  useEffect(() => () => setInstall(null), [setInstall]);
  const [installError, setInstallError] = useState('');
  /* Why the Engine refused a cancel; it says nothing any more once the install has finished */
  const refusal = useRef('');
  /* An ended install is forgotten; a failed one says why. The installed tools are read again either way: the Engine also
     reports a failure when the package itself is installed and only a tool it needs is not. */
  useEffect(() => {
    if (installation.busy || installation.cancelling || !(installation.receipt || installation.error)) return;
    const failed = installation.error || (installation.task?.status === 'failed' ? installation.task.status_message || 'the Engine stopped it' : '');
    const target = installation.receipt?.target ?? '', name = list.packages.find(item => `${item.tool?.kind}:${item.id}` === target)?.name ?? target.slice(target.indexOf(':') + 1);
    if (failed) setInstallError(`Install problem${name && ` with ${name}`}: ${withoutAddress(failed)}`);
    else setInstallError(now => now === refusal.current ? '' : now);
    changed();
    installation.forget();
  }, [installation.busy, installation.cancelling, installation.error, installation.receipt, installation.task?.status]);

  const canInstall = (item: ToolPackage) => Boolean(item.tool) && item.tool!.kind !== 'extension'
    && installation.canStart && list.inventoryReady && ENGINE_ID.test(item.id);
  const install = async (item: ToolPackage) => {
    const tool = item.tool;
    if (!tool || tool.kind === 'extension' || !canInstall(item)) return;
    const target = tool.kind;
    setInstallError('');
    await installation.start(`${target}:${tool.id}`, (signal, observer) => installTool(target, tool.id, signal, observer));
  };
  /** Stops the running install; when the Engine refuses, it runs on and the page says why */
  const cancel = async () => {
    setInstallError('');
    const { problem } = await installation.cancel();
    if (problem) setInstallError(refusal.current = `The install could not be cancelled: ${withoutAddress(problem)}`);
  };
  /** The install of one package while it runs: its step, a cancel, and the question the Engine waits on */
  const installing = (item: ToolPackage) => running && running === `${item.tool?.kind}:${item.id}`
    ? { step, label, cancel: () => void cancel(), approval: installation.task?.stage === 'approval' ? installation.task.stageEvent : undefined } : undefined;
  return { ...list, installError, dismissError: () => setInstallError(''), installation, install, canInstall, installing };
}
export type ToolTasks = ReturnType<typeof useToolTasks>;
