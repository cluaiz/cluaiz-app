import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
    Bot,
    Brain,
    ChevronDown,
    Info,
    MessageSquareText,
    RotateCcw,
    ShieldCheck,
    SlidersHorizontal,
    Sparkles,
    UserRoundCheck,
} from 'lucide-react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { ElasticSlider, SelectableCard, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import type {
    WidgetAiBehaviorSettings,
    WidgetAiLanguage,
    WidgetAiTone,
    WidgetMode,
    WidgetStudioConfig,
    WidgetThinkingEffort,
} from '../types';
import type { WindowHandoffPlacement, WindowOfflineAction } from './windowTypes';

const FIXED_SEED = 42;

interface HelpInfo {
    title: string;
    what: string;
    when: string;
    example: string;
}

function InfoTip({ info }: { info: HelpInfo }) {
    return (
        <Dropdown
            trigger={
                <button
                    type="button"
                    aria-label={`About ${info.title}`}
                    title={`What is ${info.title}?`}
                    className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)]"
                >
                    <Info size={13} aria-hidden="true" />
                </button>
            }
            popupRole="dialog"
            align="start"
            panelClassName="w-72 p-md"
        >
            <div className="flex flex-col gap-xs text-xs">
                <strong className="text-sm font-semibold text-[var(--text-primary)]">{info.title}</strong>
                <p className="text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">What:</span> {info.what}
                </p>
                <p className="text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">When to change:</span> {info.when}
                </p>
                <p className="rounded-sm bg-[var(--bg-primary)] px-sm py-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text-primary)]">Example:</span> {info.example}
                </p>
            </div>
        </Dropdown>
    );
}

function CardTitleRow({
    icon: Icon,
    title,
    description,
    right,
}: {
    icon: LucideIcon;
    title: string;
    description: string;
    right?: React.ReactNode;
}) {
    return (
        <div className="flex items-start justify-between gap-md">
            <div className="flex min-w-0 items-start gap-sm">
                <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                    <Icon size={16} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                    <h3 className="text-lg font-semibold leading-tight text-[var(--text-primary)]">{title}</h3>
                    <p className="mt-xs text-xs text-[var(--text-secondary)]">{description}</p>
                </div>
            </div>
            {right && <div className="shrink-0 pt-xs">{right}</div>}
        </div>
    );
}

const TONE_PRESETS: Array<{ id: WidgetAiTone; label: string; rule: string }> = [
    { id: 'friendly', label: 'Friendly', rule: 'Write in a warm, helpful, everyday tone.' },
    { id: 'professional', label: 'Professional', rule: 'Write politely, clearly, and formally.' },
    { id: 'concise', label: 'Short & direct', rule: 'Keep answers very short (1 to 3 sentences).' },
    { id: 'sales', label: 'Sales helper', rule: 'Help visitors compare options and invite them to book or ask.' },
    { id: 'custom', label: 'Custom', rule: '' },
];

const LANGUAGE_RULES: Record<WidgetAiLanguage, string> = {
    auto: 'Reply in the same language the visitor writes.',
    en: 'Always reply in simple English.',
    hi: 'Always reply in simple Hindi.',
    hinglish: 'Always reply in simple Hinglish (Hindi + easy English).',
};

type SliderKey = 'temperature' | 'max_tokens' | 'top_p' | 'top_k' | 'min_p' | 'repetition_penalty' | 'presence_penalty' | 'frequency_penalty';

const SLIDER_META: Record<SliderKey, { label: string; min: number; max: number; step: number; start: number; info: HelpInfo }> = {
    temperature: {
        label: 'Creativity',
        min: 0,
        max: 2,
        step: 0.05,
        start: 0.7,
        info: {
            title: 'Creativity',
            what: 'Controls how steady or creative the AI answers are.',
            when: 'Lower it for exact support/pricing answers. Raise it for brainstorming.',
            example: '0.2 = safe and repeatable. 1.0 = more varied wording.',
        },
    },
    max_tokens: {
        label: 'Answer length',
        min: 64,
        max: 4096,
        step: 64,
        start: 512,
        info: {
            title: 'Answer length',
            what: 'Sets the maximum size of one reply (in tokens — about ¾ of a word each).',
            when: 'Use Short (~128–256) for quick website chat. Use Detailed for guides.',
            example: '256 tokens ≈ 180 words (a short, easy paragraph).',
        },
    },
    top_p: {
        label: 'Word focus (Top P)',
        min: 0,
        max: 1,
        step: 0.05,
        start: 0.95,
        info: {
            title: 'Word focus (Top P)',
            what: 'Only picks words from the likeliest group that adds up to this score.',
            when: 'Usually leave on Auto unless replies feel too random.',
            example: '0.9 keeps replies focused without sounding robotic.',
        },
    },
    top_k: {
        label: 'Word pool (Top K)',
        min: 0,
        max: 200,
        step: 1,
        start: 40,
        info: {
            title: 'Word pool (Top K)',
            what: 'Limits the AI to choosing from only the top K most likely next words.',
            when: 'Lower (20) for strict facts; Auto lets the Engine decide.',
            example: '40 = pick from the 40 best next words.',
        },
    },
    min_p: {
        label: 'Drop weak words (Min P)',
        min: 0,
        max: 1,
        step: 0.01,
        start: 0.05,
        info: {
            title: 'Drop weak words (Min P)',
            what: 'Skips words that are far less likely than the best choice.',
            when: 'Leave on Auto unless answers wander off topic.',
            example: '0.05 removes unlikely or weird word choices.',
        },
    },
    repetition_penalty: {
        label: 'Less repeating',
        min: 0.5,
        max: 2,
        step: 0.05,
        start: 1,
        info: {
            title: 'Less repeating',
            what: 'Discourages the AI from repeating the same phrase over and over.',
            when: 'Raise slightly (1.1) if replies sound stuck in a loop.',
            example: '1.0 = normal. 1.15 = fewer repeated sentences.',
        },
    },
    presence_penalty: {
        label: 'New topics',
        min: -2,
        max: 2,
        step: 0.1,
        start: 0,
        info: {
            title: 'New topics',
            what: 'Pushes the AI to introduce fresh points instead of staying on one.',
            when: 'Leave at Auto/0 for factual support; raise slightly for ideas.',
            example: '0.3 = brings in slightly more variety.',
        },
    },
    frequency_penalty: {
        label: 'Fewer repeated words',
        min: -2,
        max: 2,
        step: 0.1,
        start: 0,
        info: {
            title: 'Fewer repeated words',
            what: 'Reduces repeating the exact same words multiple times.',
            when: 'Leave on Auto unless replies feel repetitive.',
            example: '0.2 = cleaner, more natural word choice.',
        },
    },
};

const ADVANCED_KEYS: SliderKey[] = [
    'top_p',
    'top_k',
    'min_p',
    'repetition_penalty',
    'presence_penalty',
    'frequency_penalty',
];

function buildCompiledPrompt(ai: WidgetAiBehaviorSettings): string {
    const lines: string[] = [];
    const tone = TONE_PRESETS.find(t => t.id === ai.tone);
    if (tone?.rule) lines.push(tone.rule);
    if (LANGUAGE_RULES[ai.language]) lines.push(LANGUAGE_RULES[ai.language]);
    if (ai.stayOnTopic) lines.push('Stay strictly on this business and its website, products, pricing, and support.');
    if (ai.noGuessing) lines.push('If you are unsure or lack facts, say honestly that you do not know instead of guessing.');
    if (ai.systemPrompt?.trim()) lines.push(ai.systemPrompt.trim());
    return lines.join('\n');
}

export function BehaviorTab({
    config,
    canEdit,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [showPrompt, setShowPrompt] = useState(false);
    const mode = config.behavior.mode;
    const ai = config.behavior.ai;
    const showAi = mode !== 'human-only';
    const showHandover = mode !== 'ai-only';
    const isHumanOnly = mode === 'human-only';

    const patchAi = (patch: Partial<WidgetAiBehaviorSettings>) => {
        onPatch(c => {
            c.behavior.ai = { ...c.behavior.ai, ...patch };
            return c;
        });
    };

    const resetAiSampling = () => {
        patchAi({
            temperature: undefined,
            max_tokens: undefined,
            top_p: undefined,
            top_k: undefined,
            min_p: undefined,
            repetition_penalty: undefined,
            presence_penalty: undefined,
            frequency_penalty: undefined,
            seed: undefined,
            thinkingEffort: 'auto',
            budgetMessage: '',
        });
    };

    const changedAdvCount =
        ADVANCED_KEYS.filter(k => ai[k] !== undefined).length + (ai.seed !== undefined ? 1 : 0);
    const compiledPrompt = buildCompiledPrompt(ai);

    const effortVal = ai.thinkingEffort;
    const effortPresetId = typeof effortVal === 'number' ? 'custom' : effortVal;

    const lengthVal = ai.max_tokens;
    const lengthPreset =
        lengthVal === undefined
            ? 'auto'
            : lengthVal <= 192
                ? 'short'
                : lengthVal <= 512
                    ? 'medium'
                    : lengthVal >= 1024
                        ? 'detailed'
                        : 'custom';

    const renderSlider = (key: SliderKey) => {
        const item = SLIDER_META[key];
        const value = ai[key];
        return (
            <div key={key} className="flex flex-col gap-xs rounded-md bg-[var(--bg-primary)] p-md">
                <div className="flex items-center justify-between gap-sm">
                    <div className="flex items-center gap-xs">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">{item.label}</span>
                        <InfoTip info={item.info} />
                    </div>
                    <div className="flex items-center gap-xs">
                        <span className={`font-mono text-xs font-medium ${value === undefined ? 'text-[var(--text-muted)]' : 'text-[var(--accent-color)]'}`}>
                            {value === undefined ? 'Auto' : key === 'max_tokens' ? `${value} tokens` : value}
                        </span>
                        {value !== undefined && (
                            <IconButton
                                size="xs"
                                aria-label={`${item.label} back to Auto`}
                                title="Reset to Auto"
                                disabled={!canEdit}
                                onClick={() => patchAi({ [key]: undefined })}
                            >
                                <RotateCcw size={12} aria-hidden="true" />
                            </IconButton>
                        )}
                    </div>
                </div>
                <ElasticSlider
                    min={item.min}
                    max={item.max}
                    step={item.step}
                    value={value ?? item.start}
                    disabled={!canEdit}
                    ariaLabel={item.label}
                    onChange={next => patchAi({ [key]: Number(next.toFixed(2)) })}
                />
            </div>
        );
    };

    return (
        <div className="flex flex-col gap-lg">
            {/* 1. Who replies */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <CardTitleRow
                    icon={Bot}
                    title="Who replies"
                    description="Decide whether visitors talk to AI, your human team, or both."
                    right={
                        <InfoTip
                            info={{
                                title: 'Who replies',
                                what: 'Switches which sections appear below and how every new chat starts.',
                                when: 'Use AI + Human for 24/7 help with team backup.',
                                example: 'Human only hides AI prompt settings and sends chats straight to your Inbox.',
                            }}
                        />
                    }
                />
                <div className="grid gap-sm sm:grid-cols-3">
                    {([
                        { id: 'ai-and-human', title: 'AI + Human', desc: 'AI answers first, team takes over anytime.' },
                        { id: 'ai-only', title: 'AI only', desc: 'Automated replies from your linked project.' },
                        { id: 'human-only', title: 'Human only', desc: 'Every chat enters the Inbox queue.' },
                    ] as const).map(opt => (
                        <SelectableCard
                            key={opt.id}
                            selected={mode === opt.id}
                            title={opt.title}
                            description={opt.desc}
                            disabled={!canEdit}
                            onClick={() => onPatch(c => { c.behavior.mode = opt.id as WidgetMode; return c; })}
                        />
                    ))}
                </div>
            </Card>

            {/* 2. How your AI talks (hidden in Human only) */}
            {showAi && (
                <Card variant="plain" padding="lg" className="gap-lg">
                    <CardTitleRow
                        icon={MessageSquareText}
                        title="How your AI talks"
                        description="Simple rules sent with every chat prompt so your assistant stays on brand."
                        right={
                            <InfoTip
                                info={{
                                    title: 'AI prompt & rules',
                                    what: 'These plain rules are combined into the hidden instructions sent before every answer.',
                                    when: 'Update tone, language, or rules whenever your support style changes.',
                                    example: 'Short & direct + Hinglish gives quick, friendly Hinglish replies.',
                                }}
                            />
                        }
                    />

                    <div className="flex flex-col gap-xs">
                        <div className="flex items-center gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Tone</span>
                            <InfoTip
                                info={{
                                    title: 'Tone',
                                    what: 'Picks the speaking style of your assistant.',
                                    when: 'Pick Short & direct for fast support, or Professional for B2B sites.',
                                    example: 'Friendly = warm and helpful like a teammate.',
                                }}
                            />
                        </div>
                        <Tabs
                            variant="segment"
                            size="sm"
                            fullWidth
                            value={ai.tone}
                            onChange={val => patchAi({ tone: val as WidgetAiTone })}
                            items={TONE_PRESETS.map(t => ({ id: t.id, label: t.label }))}
                        />
                    </div>

                    <div className="flex flex-col gap-xs">
                        <div className="flex items-center gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Reply language</span>
                            <InfoTip
                                info={{
                                    title: 'Reply language',
                                    what: 'Controls which language the assistant answers in.',
                                    when: 'Auto matches whatever language the visitor uses.',
                                    example: 'Visitor asks in Hindi → AI replies in Hindi.',
                                }}
                            />
                        </div>
                        <Tabs
                            variant="segment"
                            size="sm"
                            fullWidth
                            value={ai.language}
                            onChange={val => patchAi({ language: val as WidgetAiLanguage })}
                            items={[
                                { id: 'auto', label: 'Auto' },
                                { id: 'en', label: 'English' },
                                { id: 'hi', label: 'Hindi' },
                                { id: 'hinglish', label: 'Hinglish' },
                            ]}
                        />
                    </div>

                    <div className="flex flex-col gap-xs">
                        <div className="flex items-center gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Extra instructions (sent with every chat)</span>
                            <InfoTip
                                info={{
                                    title: 'Instructions',
                                    what: 'Your own custom rules for how the AI should help website visitors.',
                                    when: 'Add refund policy hints, business hours, or things never to promise.',
                                    example: 'Never promise custom discounts. Ask for order ID on refund questions.',
                                }}
                            />
                        </div>
                        <TextArea
                            aria-label="AI instructions"
                            rows={3}
                            value={ai.systemPrompt ?? ''}
                            disabled={!canEdit}
                            placeholder="Example: Answer in short, simple sentences. Never promise discounts without a team member."
                            onChange={e => patchAi({ systemPrompt: e.target.value })}
                        />
                    </div>

                    <div className="grid gap-sm md:grid-cols-2">
                        <div className="flex items-center justify-between gap-sm rounded-md bg-[var(--bg-primary)] px-md py-sm">
                            <div className="flex min-w-0 items-center gap-xs">
                                <ShieldCheck size={14} className="shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                                <span className="truncate text-sm font-medium text-[var(--text-primary)]">Stay on topic</span>
                                <InfoTip
                                    info={{
                                        title: 'Stay on topic',
                                        what: 'Keeps the AI focused only on your business and website.',
                                        when: 'Keep ON so visitors do not use your widget for unrelated homework or trivia.',
                                        example: 'If asked for a movie plot, AI politely steers back to your service.',
                                    }}
                                />
                            </div>
                            <ToggleSwitch
                                size="sm"
                                active={ai.stayOnTopic}
                                disabled={!canEdit}
                                aria-label="Toggle stay on topic"
                                onToggle={() => patchAi({ stayOnTopic: !ai.stayOnTopic })}
                            />
                        </div>

                        <div className="flex items-center justify-between gap-sm rounded-md bg-[var(--bg-primary)] px-md py-sm">
                            <div className="flex min-w-0 items-center gap-xs">
                                <Sparkles size={14} className="shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                                <span className="truncate text-sm font-medium text-[var(--text-primary)]">Don&apos;t guess</span>
                                <InfoTip
                                    info={{
                                        title: "Don't guess",
                                        what: 'Tells the AI to say it is unsure instead of inventing fake facts or prices.',
                                        when: 'Always recommended for customer support websites.',
                                        example: 'Unknown price → "I am not sure, let me connect you with our team."',
                                    }}
                                />
                            </div>
                            <ToggleSwitch
                                size="sm"
                                active={ai.noGuessing}
                                disabled={!canEdit}
                                aria-label="Toggle do not guess"
                                onToggle={() => patchAi({ noGuessing: !ai.noGuessing })}
                            />
                        </div>
                    </div>

                    <div className="border-t border-[var(--border-color)] pt-md">
                        <button
                            type="button"
                            onClick={() => setShowPrompt(v => !v)}
                            className="flex w-full cursor-pointer items-center justify-between text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                            <span>See exact prompt sent to AI</span>
                            <ChevronDown size={14} className={`transition-transform ${showPrompt ? 'rotate-180' : ''}`} aria-hidden="true" />
                        </button>
                        {showPrompt && (
                            <pre className="mt-sm whitespace-pre-wrap rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] p-md text-xs text-[var(--text-secondary)]">
                                {compiledPrompt || '(No rules added yet — AI uses default Engine instructions.)'}
                            </pre>
                        )}
                    </div>
                </Card>
            )}

            {/* 3. Answer style & brain (same controls as ChatSettingsDialog, plain language + Info popovers) */}
            {showAi && (
                <Card variant="plain" padding="lg" className="gap-lg">
                    <CardTitleRow
                        icon={SlidersHorizontal}
                        title="Answer style & limits"
                        description="Matches App Chat settings. Auto lets the Engine pick the best default."
                        right={
                            <Button variant="ghost" size="sm" disabled={!canEdit} onClick={resetAiSampling} title="Everything back to Auto">
                                <RotateCcw size={13} aria-hidden="true" />
                                Reset Auto
                            </Button>
                        }
                    />

                    {renderSlider('temperature')}

                    <div className="flex flex-col gap-sm rounded-md bg-[var(--bg-primary)] p-md">
                        <div className="flex items-center justify-between gap-sm">
                            <div className="flex items-center gap-xs">
                                <span className="text-sm font-semibold text-[var(--text-primary)]">Answer length</span>
                                <InfoTip info={SLIDER_META.max_tokens.info} />
                            </div>
                            <span className={`font-mono text-xs font-medium ${lengthVal === undefined ? 'text-[var(--text-muted)]' : 'text-[var(--accent-color)]'}`}>
                                {lengthVal === undefined ? 'Auto' : `${lengthVal} tokens`}
                            </span>
                        </div>
                        <Tabs
                            variant="segment"
                            size="sm"
                            fullWidth
                            value={lengthPreset === 'custom' ? 'auto' : lengthPreset}
                            onChange={val => {
                                if (val === 'auto') patchAi({ max_tokens: undefined });
                                else if (val === 'short') patchAi({ max_tokens: 192 });
                                else if (val === 'medium') patchAi({ max_tokens: 448 });
                                else if (val === 'detailed') patchAi({ max_tokens: 1024 });
                            }}
                            items={[
                                { id: 'auto', label: 'Auto' },
                                { id: 'short', label: 'Short' },
                                { id: 'medium', label: 'Medium' },
                                { id: 'detailed', label: 'Detailed' },
                            ]}
                        />
                        <ElasticSlider
                            min={64}
                            max={4096}
                            step={64}
                            value={lengthVal ?? 512}
                            disabled={!canEdit}
                            ariaLabel="Exact answer length in tokens"
                            onChange={next => patchAi({ max_tokens: Math.round(next) })}
                        />
                    </div>

                    <div className="flex flex-col gap-sm rounded-md bg-[var(--bg-primary)] p-md">
                        <div className="flex items-center justify-between gap-sm">
                            <div className="flex items-center gap-xs">
                                <Brain size={14} className="text-[var(--text-secondary)]" aria-hidden="true" />
                                <span className="text-sm font-semibold text-[var(--text-primary)]">Thinking budget</span>
                                <InfoTip
                                    info={{
                                        title: 'Thinking budget',
                                        what: 'How long the AI may think before writing its final reply.',
                                        when: 'Use Off or Low for instant website answers. Medium/High for hard questions.',
                                        example: 'Off = fastest reply. 4096 tokens = deeper step-by-step reasoning.',
                                    }}
                                />
                            </div>
                            <span className={`font-mono text-xs font-medium ${effortVal === 'auto' ? 'text-[var(--text-muted)]' : 'text-[var(--accent-color)]'}`}>
                                {typeof effortVal === 'number' ? `${effortVal} tokens` : String(effortVal)}
                            </span>
                        </div>
                        <Tabs
                            variant="segment"
                            size="sm"
                            fullWidth
                            value={effortPresetId === 'custom' ? 'auto' : effortPresetId}
                            onChange={val => patchAi({ thinkingEffort: val as WidgetThinkingEffort })}
                            items={[
                                { id: 'off', label: 'Off' },
                                { id: 'auto', label: 'Auto' },
                                { id: 'low', label: 'Low' },
                                { id: 'medium', label: 'Medium' },
                                { id: 'high', label: 'High' },
                            ]}
                        />
                        <ElasticSlider
                            min={0}
                            max={16384}
                            step={256}
                            value={typeof effortVal === 'number' ? effortVal : 2048}
                            disabled={!canEdit}
                            ariaLabel="Exact thinking budget in tokens"
                            onChange={next => patchAi({ thinkingEffort: Math.round(next) })}
                        />
                        <Input
                            label="When thinking runs out, write"
                            labelPosition="stacked"
                            value={ai.budgetMessage ?? ''}
                            disabled={!canEdit}
                            placeholder="Example: Let me give you the best answer now."
                            onChange={e => patchAi({ budgetMessage: e.target.value })}
                        />
                    </div>

                    {/* Collapsible Advanced tuning */}
                    <div className="border-t border-[var(--border-color)] pt-md">
                        <button
                            type="button"
                            onClick={() => setShowAdvanced(v => !v)}
                            className="flex w-full cursor-pointer items-center justify-between text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                            <span className="flex items-center gap-xs">
                                <span>Advanced tuning</span>
                                {changedAdvCount > 0 && <Badge tone="accent" size="sm">{changedAdvCount} changed</Badge>}
                            </span>
                            <ChevronDown size={14} className={`transition-transform ${showAdvanced ? 'rotate-180' : ''}`} aria-hidden="true" />
                        </button>
                        {showAdvanced && (
                            <div className="mt-md flex flex-col gap-sm">
                                <div className="grid gap-sm md:grid-cols-2">
                                    {ADVANCED_KEYS.map(renderSlider)}
                                </div>
                                <div className="flex items-center justify-between gap-sm rounded-md bg-[var(--bg-primary)] px-md py-sm">
                                    <div className="flex items-center gap-xs">
                                        <span className="text-sm font-medium text-[var(--text-primary)]">Same answer every time (Seed)</span>
                                        <InfoTip
                                            info={{
                                                title: 'Same answer every time',
                                                what: 'Locks a fixed random seed (42) so the same question produces the same reply.',
                                                when: 'Useful while testing prompt changes.',
                                                example: 'ON = steady repeatable tests. OFF = natural variation.',
                                            }}
                                        />
                                    </div>
                                    <ToggleSwitch
                                        size="sm"
                                        active={ai.seed !== undefined}
                                        disabled={!canEdit}
                                        aria-label="Toggle fixed seed"
                                        onToggle={() => patchAi({ seed: ai.seed === undefined ? FIXED_SEED : undefined })}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </Card>
            )}

            {/* 4. Human handover (hidden in AI only; simplified in Human only) */}
            {showHandover && (
                <Card variant="plain" padding="lg" className="gap-lg">
                    <CardTitleRow
                        icon={UserRoundCheck}
                        title={isHumanOnly ? 'Team queue & offline rules' : 'Human handover'}
                        description={
                            isHumanOnly
                                ? 'Every visitor chat goes directly to your team Inbox.'
                                : 'Control when and how visitors switch from AI to your team.'
                        }
                        right={
                            !isHumanOnly ? (
                                <ToggleSwitch
                                    size="sm"
                                    active={config.window.allowHumanHandoff}
                                    disabled={!canEdit}
                                    aria-label="Toggle human handover"
                                    onToggle={() => onPatch(c => { c.window.allowHumanHandoff = !c.window.allowHumanHandoff; return c; })}
                                />
                            ) : undefined
                        }
                    />

                    {(isHumanOnly || config.window.allowHumanHandoff) && (
                        <div className="flex flex-col gap-md">
                            <div className="grid gap-md md:grid-cols-2">
                                {!isHumanOnly && (
                                    <div className="flex flex-col gap-xs">
                                        <span className="text-xs font-medium text-[var(--text-secondary)]">Button placement</span>
                                        <Tabs
                                            variant="segment"
                                            size="sm"
                                            fullWidth
                                            value={config.window.rich.chat.handoffPlacement}
                                            onChange={val => onPatch(c => { c.window.rich.chat.handoffPlacement = val as WindowHandoffPlacement; return c; })}
                                            items={[
                                                { id: 'header', label: 'Header' },
                                                { id: 'composer', label: 'Composer' },
                                                { id: 'on-request', label: 'On request' },
                                            ]}
                                        />
                                    </div>
                                )}
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">When team is offline</span>
                                    <Tabs
                                        variant="segment"
                                        size="sm"
                                        fullWidth
                                        value={config.window.rich.chat.offlineAction}
                                        onChange={val => onPatch(c => { c.window.rich.chat.offlineAction = val as WindowOfflineAction; return c; })}
                                        items={[
                                            { id: 'form', label: 'Lead form' },
                                            { id: 'message', label: 'Offline text' },
                                        ]}
                                    />
                                </div>
                            </div>

                            <Input
                                label="Waiting banner text"
                                labelPosition="stacked"
                                value={config.window.rich.chat.handoffWaitText}
                                disabled={!canEdit}
                                onChange={e => onPatch(c => { c.window.rich.chat.handoffWaitText = e.target.value; return c; })}
                            />

                            <ElasticSlider
                                label="Handoff offline timeout"
                                min={15}
                                max={300}
                                step={15}
                                value={config.behavior.handoffTimeoutSecs}
                                formatValue={v => `${v}s`}
                                disabled={!canEdit}
                                onChange={v => onPatch(c => { c.behavior.handoffTimeoutSecs = v; return c; })}
                            />

                            {!isHumanOnly && (
                                <ElasticSlider
                                    label="Return to AI after idle"
                                    min={1}
                                    max={72}
                                    step={1}
                                    value={config.behavior.aiReturnHours}
                                    formatValue={v => `${v}h`}
                                    disabled={!canEdit}
                                    onChange={v => onPatch(c => { c.behavior.aiReturnHours = v; return c; })}
                                />
                            )}
                        </div>
                    )}
                </Card>
            )}
        </div>
    );
}
