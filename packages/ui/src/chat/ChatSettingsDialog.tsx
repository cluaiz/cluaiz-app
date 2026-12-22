import { useState } from 'react';
import { Brain, RotateCcw, Settings2, SlidersHorizontal } from '../icon/lucide';
import { Dialog } from '../overlay';
import { Button } from '../button';
import { Input, TextArea } from '../input';
import { ElasticSlider as Slider } from '../choice';
import { ToggleSwitch } from '../choice';
import { AccordionGroup } from '../display';

/** A chat's run settings; a field left out is "Auto" (not sent, so the Engine's own default applies). */
export interface ChatSamplingSettings {
    systemPrompt?: string;
    temperature?: number;
    top_p?: number;
    top_k?: number;
    min_p?: number;
    repetition_penalty?: number;
    presence_penalty?: number;
    frequency_penalty?: number;
    max_tokens?: number;
    seed?: number;
}

type SliderKey = Exclude<keyof ChatSamplingSettings, 'seed' | 'systemPrompt'>;

/**
 * Each slider in plain words. `start` is only where the knob sits while the field is unset ("Auto"); nothing
 * is sent until the user moves it, so the Engine's own default applies.
 */
const SLIDERS: Record<SliderKey, { label: string; help: string; min: number; max: number; step: number; start: number }> = {
    temperature: { label: 'Creativity', help: 'Low: exact and steady. High: more varied.', min: 0, max: 2, step: 0.05, start: 0.8 },
    max_tokens: { label: 'Answer length', help: 'The longest answer, in tokens.', min: 64, max: 8192, step: 64, start: 2048 },
    top_p: { label: 'Top P', help: 'Picks only from the likeliest words that add up to this share.', min: 0, max: 1, step: 0.05, start: 0.95 },
    top_k: { label: 'Top K', help: 'Picks only from this many likeliest words.', min: 0, max: 200, step: 1, start: 40 },
    min_p: { label: 'Min P', help: 'Drops words much less likely than the best one.', min: 0, max: 1, step: 0.01, start: 0.05 },
    repetition_penalty: { label: 'Less repeating', help: 'Above 1 repeats itself less.', min: 0.5, max: 2, step: 0.05, start: 1 },
    presence_penalty: { label: 'New topics', help: 'Higher moves on to new topics more.', min: -2, max: 2, step: 0.1, start: 0 },
    frequency_penalty: { label: 'Fewer repeated words', help: 'Higher uses the same words less often.', min: -2, max: 2, step: 0.1, start: 0 },
};
const MAIN: SliderKey[] = ['temperature', 'max_tokens'];
const ADVANCED: SliderKey[] = ['top_p', 'top_k', 'min_p', 'repetition_penalty', 'presence_penalty', 'frequency_penalty'];
/** "Same answer every time" fixes the seed to this number */
const FIXED_SEED = 42;

/** Thinking settings the input already keeps (saved in the Engine for every chat), edited here */
export interface ThinkingControls {
    effort: string | number;
    chooseEffort(value: string | number): void;
    showBudgetMessage?: boolean;
    budgetMessage: string;
    setBudgetMessage(text: string): void;
    saveBudgetMessage(): void;
}

export interface ChatSettingsDialogProps {
    open: boolean;
    onOpenChange(open: boolean): void;
    /** The settings shown; the owner keeps them (the App saves them per chat). */
    controls: ChatSamplingSettings;
    /** A changed field; undefined puts it back to Auto. */
    onChange(patch: Partial<ChatSamplingSettings>): void;
    /** Reset: every field back to Auto. */
    onReset(): void;
    /** "For this chat." when true, "For new chats." when false. */
    forThisChat?: boolean;
    thinking: ThinkingControls;
}


/** The chat's settings, opened from the input's + menu or the effort popover: instructions, creativity, length, thinking, the rest under Advanced */
export function ChatSettingsDialog({ open, onOpenChange: setOpen, controls, onChange, onReset, forThisChat = true, thinking }: ChatSettingsDialogProps) {
    const [advanced, setAdvanced] = useState(false);
    if (!open) return null;
    const changed = ADVANCED.filter(key => controls[key] !== undefined).length + (controls.seed !== undefined ? 1 : 0);

    const row = (key: SliderKey) => {
        const item = SLIDERS[key], value = controls[key];
        return <div key={key} className="space-y-xs">
            <div className="flex items-center justify-between gap-sm text-base">
                <span><span className="font-semibold text-[var(--text-primary)]">{item.label}</span>
                    <span className="block text-xs text-[var(--text-muted)]">{item.help}</span></span>
                <span className="flex items-center gap-xs">
                    <span className={`font-mono text-sm ${value === undefined ? 'text-[var(--text-muted)]' : 'text-[var(--accent-color)]'}`}>{value ?? 'Auto'}</span>
                    {value !== undefined && <Button variant="bare" type="button" aria-label={`${item.label}: back to Auto`} title="Back to Auto"
                        onClick={() => onChange({ [key]: undefined })}
                        className="rounded-sm p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"><RotateCcw size={12} /></Button>}
                </span>
            </div>
            <Slider min={item.min} max={item.max} step={item.step} value={value ?? item.start}
                onChange={next => onChange({ [key]: Number(next.toFixed(2)) })} />
        </div>;
    };

    return <Dialog open onOpenChange={setOpen} size="md" className="!border-0" icon={<SlidersHorizontal />} title="Chat settings"
        description={`${forThisChat ? 'For this chat.' : 'For new chats.'} Auto lets the Engine choose.`}
        headerExtra={<Button variant="ghost" size="sm" onClick={() => onReset()} title="Everything back to Auto"><RotateCcw size={13} /> Reset</Button>}>
            <div className="space-y-5">
                <TextArea label="Instructions" value={controls.systemPrompt ?? ''} rows={3} placeholder="For example: answer in short, simple sentences"
                    onChange={event => onChange({ systemPrompt: event.target.value })} />
                {MAIN.map(row)}
                <div className="space-y-md rounded-[var(--radius-lg)] p-md">
                    <div className="flex items-center justify-between gap-sm text-base">
                        <span className="flex items-center gap-sm font-semibold text-[var(--text-primary)]"><Brain size={14} /> Thinking budget</span>
                        <span className="flex items-center gap-xs">
                            <span className="font-mono text-sm text-[var(--accent-color)]">{typeof thinking.effort === 'number' ? `${thinking.effort} tokens` : String(thinking.effort)}</span>
                            {typeof thinking.effort === 'number' && <Button variant="bare" type="button" aria-label="Thinking budget: back to Auto" title="Back to Auto"
                                onClick={() => thinking.chooseEffort('auto')} className="rounded-sm p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"><RotateCcw size={12} /></Button>}
                        </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">How long the model may think, in tokens. The effort button in the input picks Low to Max; this sets an exact number. Saved for every chat.</p>
                    <Slider min={0} max={32768} step={256} value={typeof thinking.effort === 'number' ? thinking.effort : 4096}
                        onChange={next => thinking.chooseEffort(Math.round(next))} />
                    {thinking.showBudgetMessage !== false && <Input label="When thinking runs out, write" labelPosition="stacked" value={thinking.budgetMessage} placeholder="For example: I have to answer now."
                        onChange={event => thinking.setBudgetMessage(event.target.value)} onBlur={thinking.saveBudgetMessage} />}
                </div>
                <AccordionGroup icon={<Settings2 size={13} />} title="Advanced" count={changed ? `${changed} changed` : ''}
                    open={advanced} onToggle={() => setAdvanced(value => !value)}>
                    <div className="space-y-5 p-md">
                        {ADVANCED.map(row)}
                        <div className="flex items-center justify-between gap-md">
                            <div>
                                <div className="text-base font-semibold text-[var(--text-primary)]">Same answer every time</div>
                                <p className="text-xs text-[var(--text-muted)]">The same question gets the same answer.</p>
                            </div>
                            <ToggleSwitch active={controls.seed !== undefined} aria-label="Same answer every time"
                                onToggle={() => onChange({ seed: controls.seed === undefined ? FIXED_SEED : undefined })} />
                        </div>
                    </div>
                </AccordionGroup>
            </div>
    </Dialog>;
}
