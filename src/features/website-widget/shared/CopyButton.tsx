import { useEffect, useRef, useState } from 'react';
import { IconButton } from '@cluaiz/ui/button';
import { toast } from '@cluaiz/ui/feedback';
import { Check, Copy } from '@cluaiz/ui/icon/lucide';

/** The check comes only after the text is really on the clipboard */
export function CopyButton({ text, what }: { text: string; what: string }) {
    const [copied, setCopied] = useState(false), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const copy = () => void navigator.clipboard.writeText(text).then(() => { setCopied(true); clearTimeout(timer.current); timer.current = setTimeout(() => setCopied(false), 1500); }, () => toast.error(`The ${what} could not be copied.`));
    return <IconButton size="sm" aria-label={copied ? 'Copied' : `Copy the ${what}`} title={copied ? 'Copied' : `Copy the ${what}`} onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />}</IconButton>;
}
