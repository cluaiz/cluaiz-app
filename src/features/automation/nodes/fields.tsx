import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { parse } from 'yaml';
import { CodeEditor } from '@cluaiz/ui/code';
import { Input, type InputProps } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { toYaml } from '../model/flowDoc';
import { ModelChoice } from '../../chat/components/ModelChoice';
import { useChatModelChoices } from '../../chat/hooks/useChatModelChoices';

/** A titled part of a node's form */
export function Section({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
    return <section className="space-y-sm">
        <div>
            <h4 className="text-2xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">{title}</h4>
            {hint && <p className="text-xs text-[var(--text-muted)]">{hint}</p>}
        </div>
        {children}
    </section>;
}

/** One labelled row of a node's form */
export function Row({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
    return <div className="space-y-1">
        <div className="text-xs font-medium text-[var(--text-secondary)]">{label}</div>
        {children}
        {hint && <p className="text-2xs text-[var(--text-muted)]">{hint}</p>}
    </div>;
}

/**
 * A text input that shows what is typed while it has the cursor, though the file keeps the value it means: "0.0" on the
 * way to "0.01" is kept as 0, "1." on the way to "1.5" as 1, and the field still shows what was typed.
 */
export function TextField({ value, onText, ...props }: Omit<InputProps, 'value' | 'onChange'> & { value: string; onText: (text: string) => void }) {
    const [draft, setDraft] = useState<string | null>(null);
    return <Input {...props} value={draft ?? value}
        onFocus={event => { setDraft(value); props.onFocus?.(event); }}
        onBlur={event => { setDraft(null); props.onBlur?.(event); }}
        onChange={event => { setDraft(event.target.value); onText(event.target.value); }} />;
}

const UNITS = [{ value: 's', label: 'seconds' }, { value: 'm', label: 'minutes' }, { value: 'h', label: 'hours' }, { value: 'd', label: 'days' }];
const SIMPLE = /^(\d+)(s|m|h|d)$/;

/** A duration as the Engine writes it (`5m`, `2h`): a number and a unit; another form (`1h30m`, `500ms`) is typed as it is */
export function DurationField({ value, onChange, label, placeholder = '5m' }: { value: unknown; onChange: (next: string | undefined) => void; label: string; placeholder?: string }) {
    const text = typeof value === 'string' ? value : '';
    const simple = SIMPLE.exec(text);
    if (text && !simple) return <Input sizeVariant="sm" aria-label={label} value={text} placeholder={placeholder} onChange={event => onChange(event.target.value || undefined)} />;
    const amount = simple ? simple[1] : '', unit = simple ? simple[2] : 'm';
    return <div className="flex items-center gap-1.5">
        <Input sizeVariant="sm" type="number" min={0} aria-label={label} wrapperClassName="w-28" value={amount} placeholder={placeholder.replace(/\D/g, '') || '5'}
            onChange={event => onChange(event.target.value === '' ? undefined : `${Math.max(0, Math.floor(Number(event.target.value)))}${unit}`)} />
        <Dropdown size="sm" aria-label={`${label} unit`} value={unit} options={UNITS} onChange={next => onChange(`${amount || '1'}${next}`)} />
    </div>;
}

/** A model for an ask or agent step: the App's model picker (local and cloud, as in the chat); empty is the default chat model */
export function ModelField({ value, onChange }: { value: unknown; onChange: (model: string | undefined) => void }) {
    const models = useChatModelChoices();
    return <ModelChoice value={typeof value === 'string' ? value : ''} onChange={next => onChange(next || undefined)}
        local={models.local} cloud={models.cloud} extras={[{ value: '', label: 'The default chat model' }]} className="w-full max-w-[420px]" typed
        localNotice={<p className="px-sm py-xs text-sm text-[var(--text-muted)]">{models.loading ? 'Reading the installed models…' : models.error || 'No chat model is installed. Download one in Toolkit → AI Models.'}</p>} />;
}

/** A value as text with its keys in one order, so two values that differ only in key order read the same */
const canonical = (value: unknown): string => JSON.stringify(value, (_, item: unknown) => item !== null && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))) : item);

/** A part of the file as YAML, read on every change that parses (and, for a step or trigger, is an object) */
export function YamlPart({ value, onChange, height = 320, object = false, refuse }: { value: unknown; onChange: (value: unknown) => void; height?: number; object?: boolean;
    /** Says why a parsed change is not taken (it is then not written), or null */
    refuse?: (value: unknown) => string | null }) {
    const text = useMemo(() => toYaml(value), [value]);
    const [draft, setDraft] = useState(text);
    const [error, setError] = useState('');
    // What this editor wrote last: when the file comes back with it, the text being typed stays as it is
    const wrote = useRef<string | null>(null);
    useEffect(() => { if (canonical(value) === wrote.current) return; wrote.current = null; setDraft(text); setError(''); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
    return <div className="space-y-1.5">
        <CodeEditor value={draft} language="yaml" height={height} showToolbar={false} showStatusBar={false} showLineNumbers onChange={next => {
            setDraft(next);
            try {
                const parsed: unknown = parse(next);
                if (object && (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed))) { setError('This part must stay an object'); return; }
                const refused = refuse?.(parsed);
                if (refused) { setError(refused); return; }
                setError(''); wrote.current = canonical(parsed); onChange(parsed);
            }
            catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
        }} />
        {error && <p className="text-2xs text-[var(--status-error)]">{error}</p>}
    </div>;
}
