import React, { useState } from 'react';
import { Eye, EyeOff, Key, Shield, Terminal } from '../../../../packages/sdk/src/icons/animated/named';
import { client } from '../../../api';
import { permissionApi } from '../../../api/engine/permission/permission.api';
import { usePermissionStore } from '../../../api/engine/permission/permission.store';
import { useEngineStore } from '../../../store/engine/useEngineStore';
import { toast } from '@cluaiz/ui/feedback';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';

export function AuthTokenModal() {
  const isOpen = usePermissionStore((s) => s.isAuthModalOpen);
  const setOpen = usePermissionStore((s) => s.setAuthModalOpen);
  const fetchPermission = usePermissionStore((s) => s.fetchPermission);

  const [tokenInput, setTokenInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  if (!isOpen) return null;

  const handleConnect = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanToken = tokenInput.trim();
    if (!cleanToken) {
      setErrorMsg('Please enter a valid API Bearer token.');
      return;
    }

    setIsVerifying(true);
    setErrorMsg(null);

    try {
      // Set token via unified client and verify against permission endpoint
      client.setToken(cleanToken);
      const res = await permissionApi.getPermission();
      
      if (res && (res.status === 'success' || Boolean((res as any).permission))) {
        toast.success('Successfully authenticated with Cluaiz Engine');
        setOpen(false);
        setTokenInput('');
        // Refresh application permissions state
        await fetchPermission();
        // Also refresh engine settings so offline guard unlocks
        await useEngineStore.getState().initEngineSettings();
      } else {
        setErrorMsg('Authentication failed: Engine rejected this token.');
        client.setToken(null);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(`Verification failed: ${msg}`);
      client.setToken(null);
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
      title="Engine authentication required"
      description="API security is active on Cluaiz Engine"
      onSubmit={() => void handleConnect()}
      actions={[
        { label: 'Cancel', variant: 'ghost', onClick: handleClose },
        { label: isVerifying ? 'Verifying...' : <><Key className="w-4 h-4" /> Connect</>, type: 'submit', disabled: !tokenInput.trim(), loading: isVerifying },
      ]}>
      <div className="space-y-lg">
        {/* Terminal Command Helper Callout */}
        <div className="p-md text-sm rounded-lg bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-sm">
          <div className="flex items-center gap-sm text-[var(--text-secondary)] font-medium">
            <Terminal className="w-4 h-4 text-[var(--accent-color)]" />
            <span>How to find your token:</span>
          </div>

          <p className="text-[var(--text-muted)] text-xs leading-relaxed">
            If you already generated an API key, paste it below. Otherwise, on the
            computer running the Engine, use this command to show its session token.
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
          <Input
            type={showPassword ? 'text' : 'password'}
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="Paste token here..."
            className="font-mono"
            autoFocus
            rightElement={
              <IconButton
                size="sm"
                iconSize={16}
                aria-label={showPassword ? 'Hide token' : 'Show token'}
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </IconButton>
            }
          />
        </div>

        {errorMsg && (
          <div className="p-2.5 text-sm text-[var(--status-error)] bg-[var(--status-error)]/10 border border-[var(--status-error)]/20 rounded-lg">
            {errorMsg}
          </div>
        )}
      </div>
    </Dialog>
  );
}
