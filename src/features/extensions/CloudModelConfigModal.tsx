import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  type CloudProviderId,
  CLOUD_PROVIDERS,
  useCloudProviderStore,
} from '../../store/cloud/useCloudProviderStore';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { X, Key, ExternalLink, Check, Trash2, Eye, EyeOff, ShieldCheck, AlertCircle } from '../../../packages/sdk/src/icons/animated/named';
import { motionDuration, motionEase } from '@cluaiz/ui/motion';

interface CloudModelConfigModalProps {
  providerId: CloudProviderId | null;
  onClose: () => void;
}

export const CloudModelConfigModal: React.FC<CloudModelConfigModalProps> = ({
  providerId,
  onClose,
}) => {
  const { apiKeys, customBaseUrls, setApiKey, removeApiKey } = useCloudProviderStore();
  const [keyInput, setKeyInput] = useState('');
  const [baseUrlInput, setBaseUrlInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const provider = providerId ? CLOUD_PROVIDERS[providerId] : null;

  useEffect(() => {
    if (providerId) {
      setKeyInput(apiKeys[providerId] || '');
      setBaseUrlInput(customBaseUrls[providerId] || provider?.defaultBaseUrl || '');
      setSavedSuccess(false);
    }
  }, [providerId, apiKeys, customBaseUrls, provider]);

  if (!providerId || !provider) return null;

  const isConfigured = Boolean(apiKeys[providerId] && apiKeys[providerId].trim().length > 0);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim()) return;
    setApiKey(providerId, keyInput.trim(), baseUrlInput.trim() || undefined);
    setSavedSuccess(true);
    setTimeout(() => {
      onClose();
    }, 700);
  };

  const handleRemove = () => {
    removeApiKey(providerId);
    setKeyInput('');
    setSavedSuccess(false);
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-dropdown flex items-center justify-center p-lg bg-black/75 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: motionDuration.normal, ease: motionEase.standard }}
          className="w-full max-w-md bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl shadow-[var(--shadow-overlay)] overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-lg border-b border-[var(--border-color)]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[var(--bg-tertiary)] border border-[var(--border-color)] flex items-center justify-center text-[var(--accent-color)]">
                <Key size={16} />
              </div>
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  Configure {provider.name}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">{provider.company}</p>
              </div>
            </div>
            <Button variant="bare"
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
            >
              <X size={16} />
            </Button>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSave} className="p-lg space-y-lg">
            {/* Status notification */}
            {isConfigured && !savedSuccess && (
              <div className="flex items-center gap-sm p-2.5 rounded-lg bg-[var(--status-success)]/10 border border-[var(--status-success)]/20 text-[var(--status-success)] text-sm">
                <ShieldCheck size={15} className="shrink-0" />
                <span>API Key configured & stored securely in local browser vault.</span>
              </div>
            )}

            {savedSuccess && (
              <div className="flex items-center gap-sm p-2.5 rounded-lg bg-[var(--status-success)]/15 border border-[var(--status-success)]/30 text-[var(--status-success)] text-sm font-semibold animate-pulse">
                <Check size={15} className="shrink-0" />
                <span>Settings saved successfully!</span>
              </div>
            )}

            {/* API Key Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <label className="font-semibold text-[var(--text-primary)]">
                  API Key <span className="text-[var(--status-error)]">*</span>
                </label>
                <a
                  href={provider.docsUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-center gap-xs text-xs text-[var(--accent-color)] hover:underline"
                >
                  <span>Get API Key</span>
                  <ExternalLink size={10} />
                </a>
              </div>

              <div className="relative">
                <Input
                  type={showKey ? 'text' : 'password'}
                  value={keyInput}
                  onChange={e => setKeyInput(e.target.value)}
                  placeholder={provider.apiKeyHelp}
                  wrapperClassName="w-full pr-9 font-mono text-sm"
                />
                <Button variant="bare"
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-xs cursor-pointer"
                  title={showKey ? 'Hide Key' : 'Show Key'}
                >
                  {showKey ? <EyeOff size={13} /> : <Eye size={13} />}
                </Button>
              </div>
              <p className="text-2xs text-[var(--text-muted)]">
                Never sent to any third-party servers. Communicates directly from your device to {provider.name}.
              </p>
            </div>

            {/* Custom Endpoint URL (optional) */}
            <div className="space-y-1.5 pt-xs">
              <label className="block text-sm font-semibold text-[var(--text-primary)]">
                Base URL <span className="text-2xs font-normal text-[var(--text-muted)]">(Optional proxy / endpoint)</span>
              </label>
              <Input
                type="text"
                value={baseUrlInput}
                onChange={e => setBaseUrlInput(e.target.value)}
                placeholder={provider.defaultBaseUrl || 'https://api.example.com/v1'}
                wrapperClassName="w-full font-mono text-sm"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-md border-t border-[var(--border-color)]">
              {isConfigured ? (
                <Button variant="bare"
                  type="button"
                  onClick={handleRemove}
                  className="flex items-center gap-1.5 text-sm text-[var(--status-error)] hover:brightness-125 hover:underline cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Remove Key</span>
                </Button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-sm">
                <Button variant="ghost" size="sm" type="button" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  type="submit"
                  disabled={!keyInput.trim()}
                >
                  Save & Connect
                </Button>
              </div>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

