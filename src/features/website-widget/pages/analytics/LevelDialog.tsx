import { useState } from 'react';
import { SelectableCard, ToggleSwitch } from '@cluaiz/ui/choice';
import { Button } from '@cluaiz/ui/button';
import { Field } from '@cluaiz/ui/form';
import { ChevronRight } from '@cluaiz/ui/icon/lucide';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { ANALYTICS_LEVELS, type AnalyticsSettings } from '../../data/analyticsRecords.ts';
import { refusalText } from '../../shared/serverProblem.ts';
import { LEVELS } from './analyticsText.ts';

const NUMBERS: { field: 'keep_days' | 'keep_visit_days' | 'sample_percent' | 'flush_seconds'; label: string; says: string; least: number; most: number }[] = [
    { field: 'keep_days', label: 'Keep the day numbers (days)', says: 'Small: a few rows for each day.', least: 1, most: 1100 },
    { field: 'keep_visit_days', label: 'Keep single visits (days)', says: 'Only Detailed and Live store visits.', least: 1, most: 400 },
    { field: 'sample_percent', label: 'Visits with details (of 100)', says: 'Fewer is less work. Visits, pages and sources are always counted in full.', least: 1, most: 100 },
    { field: 'flush_seconds', label: 'Write the numbers every (seconds)', says: 'Longer is less work. New numbers are seen later.', least: 5, most: 3600 },
];

/** How much is counted, with what it costs the server. The server has the last word on every value. */
export function LevelDialog({ settings, readOnly, onSave, onClose }: { settings: AnalyticsSettings; readOnly: boolean; onSave(settings: AnalyticsSettings): Promise<void>; onClose(): void }) {
    const [draft, setDraft] = useState(settings), [typed, setTyped] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), [more, setMore] = useState(false);
    const wrong = NUMBERS.filter(({ field, least, most }) => { const text = typed[field]; return text !== undefined && !(/^\d+$/.test(text.trim()) && Number(text) >= least && Number(text) <= most); });
    const save = async () => {
        setBusy(true);
        setProblem('');
        try { await onSave({ ...draft, ...Object.fromEntries(Object.entries(typed).map(([field, text]) => [field, Number(text)])) }); onClose(); } catch (error) { setProblem(refusalText(error)); setBusy(false); }
    };
    return <Dialog open size="lg" onClose={onClose} title="How much is counted" description="More detail is more work for your server. You can change it at any time." actions={readOnly ? [{ label: 'Close', onClick: onClose }] : [{ label: 'Cancel', onClick: onClose }, { label: 'Save', loading: busy, disabled: wrong.length > 0, onClick: () => void save() }]}>
        <div role="radiogroup" aria-label="Level" className="grid gap-sm sm:grid-cols-2">{ANALYTICS_LEVELS.map(level => <SelectableCard key={level} role="radio" type="button" disabled={readOnly} selected={draft.level === level} title={LEVELS[level].label}
            description={<><span className="block">{LEVELS[level].gives}</span><span className="mt-xs block">{LEVELS[level].costs}</span></>} onClick={() => setDraft({ ...draft, level })} />)}</div>
        {draft.level !== 'off' && !readOnly && <div className="mt-lg"><Button size="sm" variant="ghost" aria-expanded={more} onClick={() => setMore(!more)}><ChevronRight size={14} aria-hidden="true" className={more ? 'rotate-90' : ''} />Storage and exactness</Button>{more && <div className="grid gap-lg pt-sm sm:grid-cols-2">
            {NUMBERS.filter(({ field }) => draft.level !== 'basic' || field === 'keep_days' || field === 'flush_seconds').map(({ field, label, says, least, most }) => <Field key={field} label={label} description={says} error={wrong.some(one => one.field === field) ? `A whole number from ${least} to ${most.toLocaleString()}` : undefined}>
                <Input sizeVariant="sm" inputMode="numeric" value={typed[field] ?? String(draft[field])} onChange={event => setTyped({ ...typed, [field]: event.target.value })} /></Field>)}
            <label className="flex items-center justify-between gap-md text-sm text-[var(--text-primary)]"><span>Ask visitors first<span className="block text-xs text-[var(--text-secondary)]">Who says no is counted in the Basic numbers only.</span></span><ToggleSwitch size="sm" active={draft.ask_consent} aria-label="Ask visitors first" onToggle={() => setDraft({ ...draft, ask_consent: !draft.ask_consent })} /></label>
        </div>}</div>}
        <p className="m-0 mt-lg text-xs text-[var(--text-secondary)]">On every level: what visitors type, their network address and cookies of other websites are not stored.</p>
        {problem && <p role="alert" className="m-0 mt-md text-sm text-[var(--status-error)]">{problem}</p>}
    </Dialog>;
}
