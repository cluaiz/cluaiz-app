import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Icons as AnimatedIcons } from '../../../components/animate-ui/icons';
import { client } from '../../../api';
import { permissionApi } from '../../../api/engine/permission/permission.api';
import { usePermissionStore } from '../../../api/engine/permission/permission.store';
import { useEngineStore } from '../../../store/engine/useEngineStore';
import { toast } from '../../../components/ui/toast';
import { Button, IconButton, Input } from '../../../../packages/sdk/src/ui';
const { Key, Shield, Eye, EyeOff, Loader2, Terminal, X } = AnimatedIcons;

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
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.2 }}
          className="relative w-full max-w-md p-6 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl shadow-2xl text-[var(--text-primary)]"
        >
          {/* Close button */}
          <Button
            variant="bare"
            onClick={handleClose}
            className="absolute top-4 right-4 p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] transition-colors cursor-pointer"
            title="Dismiss"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </Button>

          {/* Header */}
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 bg-[var(--accent-color)]/10 border border-[var(--accent-color)]/25 rounded-xl text-[var(--accent-color)] flex-shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">Engine Authentication Required</h3>
              <p className="text-xs text-[var(--text-muted)]">API security is active on Cluaiz Engine</p>
            </div>
          </div>

          {/* Terminal Command Helper Callout */}
          <div className="p-3 mb-4 text-xs rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-2">
            <div className="flex items-center gap-2 text-[var(--text-secondary)] font-medium">
              <Terminal className="w-4 h-4 text-[var(--accent-color)]" />
              <span>How to find your token:</span>
            </div>

            <p className="text-[var(--text-muted)] text-px-11 leading-relaxed">
              If you already generated an API key, paste it below. Otherwise, on the
              computer running the Engine, use this command to show its session token.
            </p>
            <div className="flex items-center justify-between gap-2">
              <code className="select-all text-xs">cluaiz token session</code>
              <Button variant="bare" type="button" className="text-xs underline cursor-pointer" onClick={() => {
                void navigator.clipboard.writeText('cluaiz token session').then(
                  () => toast.success('Command copied'),
                  () => toast.error('Could not copy the command'),
                );
              }}>Copy command</Button>
            </div>
            <p className="text-[var(--text-muted)] text-px-11 leading-relaxed">
              On older Engine builds, open the <code>session.token</code> file in the Cluaiz home folder.
            </p>
          </div>

          {/* Token Input Form */}
          <form onSubmit={handleConnect} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5 flex items-center justify-between">
                <span>API Token</span>
                <span className="text-px-11 text-[var(--text-muted)] font-mono">e.g. sk-cluaiz-758cfa11...</span>
              </label>
              <Input
                type={showPassword ? 'text' : 'password'}
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste token here..."
                sizeVariant="lg"
                className="!h-auto !py-2 !px-3 !text-sm !bg-[var(--bg-primary)] !rounded-xl font-mono"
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
              <div className="p-2.5 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg">
                {errorMsg}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button variant="bare"
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-tertiary)] transition-colors cursor-pointer"
              >
                Cancel
              </Button>
              <Button variant="bare"
                type="submit"
                disabled={isVerifying || !tokenInput.trim()}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold ui-btn-primary rounded-lg shadow-md transition-all cursor-pointer"
              >
                {isVerifying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <Key className="w-4 h-4" />
                    <span>Connect</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
