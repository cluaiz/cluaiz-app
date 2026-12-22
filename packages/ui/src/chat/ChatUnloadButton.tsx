import React from 'react';
import { Loader2, Power } from '../icon/lucide';
import { Button } from '../button';

export interface ChatUnloadButtonProps {
    /** The loaded model; nothing is drawn without it. */
    model?: string | null;
    /** Frees the model from memory; the button spins until it settles. */
    onUnload(model: string): Promise<unknown> | void;
}

/** "Unload" after the model in the chat header (like `ollama stop`): shows while a model is loaded. */
export function ChatUnloadButton({ model, onUnload }: ChatUnloadButtonProps) {
    const [busy, setBusy] = React.useState(false);
    if (!model) return null;
    const unload = async () => {
        if (busy) return;
        setBusy(true);
        try { await onUnload(model); } finally { setBusy(false); }
    };
    return <Button variant="ghost" size="sm" onClick={() => void unload()} disabled={busy}
        title={`Unload ${model} from memory`} aria-label={`Unload ${model}`} className="ml-xs shrink-0 gap-1.5">
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Power size={14} />}
        <span className="hidden @md/chat:inline">{busy ? 'Unloading…' : 'Unload'}</span>
    </Button>;
}
