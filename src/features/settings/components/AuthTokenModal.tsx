import React, { useState } from 'react';
import { Key, Shield, Terminal } from '@cluaiz/ui/icon';
import { client } from '../../../api';
import { checkKey, cleanKey, connectProblem } from '../../../api/engine/permission/connectKey';
import { usePermissionStore } from '../../../api/engine/permission/permission.store';
import { useEngineStore } from '../../../store/engine/useEngineStore';
import { toast } from '@cluaiz/ui/feedback';
import { Button } from '@cluaiz/ui/button';
import { PasswordInput } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';

export function AuthTokenModal() {
  const isOpen = usePermissionStore((s) => s.isAuthModalOpen);
  const setOpen = usePermissionStore((s) => s.setAuthModalOpen);
  const fetchPermission = usePermissionStore((s) => s.fetchPermission);
  const before = usePermissionStore((s) => s.afterConnect !== null);

  const [tokenInput, setTokenInput] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  if (!isOpen) return null;

  const handleConnect = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const key = cleanKey(tokenInput);
    if (!key) {
      setErrorMsg('Paste a key first.');
      return;
    }

    setIsVerifying(true);
    setErrorMsg(null);
    try {
      // Checked before it is used, so a wrong key never replaces one that works
      const { owner } = await checkKey(key);
      client.setToken(key);
      const next = usePermissionStore.getState().afterConnect;
      setOpen(false);
      setTokenInput('');
      toast.success(owner ? 'Connected to the Engine' : 'Connected with an API key. Keys and login settings need the session token.');
      await fetchPermission();
      await useEngineStore.getState().initEngineSettings();
      next?.();
    } catch (err: unknown) {
      setErrorMsg(connectProblem(err, client.getBaseUrl()));
    } finally {
      setIsVerifying(false);
    }
  };

  const handleClose = () => {
    setOpen(false);
    setErrorMsg(null);
  };

  return (
    <Dialog open onClose={handleClose} size="md" icon={<Shield />}
      title={before ? 'Connect this browser first' : 'This Engine needs a key'}
      description={before ? 'Once the login is on, this page needs a key too. Give it one now, so you are not locked out.' : 'Its login is on, or the key used until now stopped working.'}
      onSubmit={() => void handleConnect()}
      actions={[
        { label: 'Cancel', variant: 'ghost', onClick: handleClose },
        { label: isVerifying ? 'Verifying...' : <><Key className="w-4 h-4" /> Connect</>, type: 'submit', disabled: !tokenInput.trim(), loading: isVerifying },
      ]}>
      <div className="space-y-lg">
        {/* Terminal Command Helper Callout */}
        <div className="p-md text-sm rounded-[var(--radius-lg)] bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-sm">
          <div className="flex items-center gap-sm text-[var(--text-secondary)] font-medium">
            <Terminal className="w-4 h-4 text-[var(--accent-color)]" />
            <span>Where to get a key</span>
          </div>

          <p className="text-[var(--text-muted)] text-xs leading-relaxed">
            Run this command on the computer of the Engine. It shows the session token, which
            may do everything and is new at every start of the Engine. An API key works too,
            but it cannot change keys or the login.
          </p>
          <div className="flex items-center justify-between gap-sm">
            <code className="select-all text-sm">cluaiz token session</code>
            <Button variant="bare" type="button" className="text-sm underline cursor-pointer" onClick={() => {
              void navigator.clipboard.writeText('cluaiz token session').then(
                () => toast.success('Command copied'),
                () => toast.error('Could not copy the command'),
              );
            }}>Copy command</Button>
          </div>
          <p className="text-[var(--text-muted)] text-xs leading-relaxed">
            On older Engine builds, open the <code>session.token</code> file in the Cluaiz home folder.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5 flex items-center justify-between">
            <span>API Token</span>
            <span className="text-xs text-[var(--text-muted)] font-mono">e.g. sk-cluaiz-758cfa11...</span>
          </label>
          <PasswordInput
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="Paste token here..."
            className="font-mono"
            autoFocus
            showLabel="Show token"
            hideLabel="Hide token"
          />
        </div>

        {errorMsg && (
          <div className="p-2.5 text-sm text-[var(--status-error)] bg-[var(--status-error)]/10 border border-[var(--status-error)]/20 rounded-[var(--radius-lg)]">
            {errorMsg}
          </div>
        )}
      </div>
    </Dialog>
  );
}
