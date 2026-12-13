import React, { useState, useEffect } from 'react';
import {
  type CloudProviderId,
  CLOUD_PROVIDERS,
  useCloudProviderStore,
} from '../../store/cloud/useCloudProviderStore';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { Key, ExternalLink, Check, Trash2, Eye, EyeOff, ShieldCheck, AlertCircle } from '../../../packages/sdk/src/icons/animated/named';
import { Dialog } from '@cluaiz/ui/overlay';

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

  const handleSave = () => {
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
    <Dialog open onClose={onClose} size="sm" icon={<Key />} title={`Configure ${provider.name}`} description={provider.company}
      onSubmit={handleSave}
      footer={isConfigured && <Button variant="ghost" type="button" onClick={handleRemove} className="text-[var(--status-error)]">
        <Trash2 size={13} /> Remove key
      </Button>}
      actions={[
        { label: 'Cancel', variant: 'ghost', onClick: onClose },
        { label: 'Save & Connect', type: 'submit', disabled: !keyInput.trim() },
      ]}>
      <div className="space-y-lg">
        {/* Status notification */}
        {isConfigured && !savedSuccess && (
          <div className="flex items-center gap-sm p-2.5 rounded-[var(--radius-lg)] bg-[var(--status-success)]/10 border border-[var(--status-success)]/20 text-[var(--status-success)] text-sm">
            <ShieldCheck size={15} className="shrink-0" />
            <span>API Key configured & stored securely in local browser vault.</span>
          </div>
        )}

        {savedSuccess && (
          <div className="flex items-center gap-sm p-2.5 rounded-[var(--radius-lg)] bg-[var(--status-success)]/15 border border-[var(--status-success)]/30 text-[var(--status-success)] text-sm font-semibold animate-pulse">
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
      </div>
    </Dialog>
  );
};
