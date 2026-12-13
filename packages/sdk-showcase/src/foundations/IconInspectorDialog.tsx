import React, { useRef, useState } from 'react';
import type { AnimatedIconTrigger } from '../../../sdk/src/icons/animated';
import { iconByName } from '../../../sdk/src/icons/iconByName';
import { Badge } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { IconButton } from '@cluaiz/ui/button';
import { CodeBlock } from '../../../sdk/src/ui/markdown/CodeBlock';
import { Dialog, DialogContent } from '@cluaiz/ui/overlay';
import { Tabs } from '@cluaiz/ui/navigation';
import { ElasticSlider } from '@cluaiz/ui/choice';

const COLOR_OPTIONS = [
    { id: 'theme', label: 'Theme Default (currentColor)', value: 'currentColor', swatch: 'var(--text-primary)' },
    { id: 'accent', label: 'Theme Accent', value: 'var(--accent-color)', swatch: 'var(--accent-color)' },
    { id: 'coral', label: 'Coral', value: 'tomato', swatch: 'tomato' },
    { id: 'sky', label: 'Sky Blue', value: 'deepskyblue', swatch: 'deepskyblue' },
    { id: 'emerald', label: 'Emerald', value: 'mediumseagreen', swatch: 'mediumseagreen' },
    { id: 'amber', label: 'Amber', value: 'orange', swatch: 'orange' },
    { id: 'violet', label: 'Violet', value: 'mediumpurple', swatch: 'mediumpurple' },
] as const;

function buildUsageCode(
    name: string,
    size: number,
    duration: number,
    color: string,
    trigger: AnimatedIconTrigger,
): string {
    const props = [`size={${size}}`, `duration={${Number(duration.toFixed(2))}}`];
    if (color !== 'currentColor') {
        props.push(`color="${color}"`);
    }
    if (trigger !== 'hover') {
        props.push(`trigger="${trigger}"`);
    }

    return `import { ${name}Icon } from '@cluaiz/icon';

<${name}Icon
  ${props.join('\n  ')}
/>`;
}

interface IconInspectorDialogProps {
    iconName: string | null;
    onClose: () => void;
}

export function IconInspectorDialog({ iconName, onClose }: IconInspectorDialogProps) {
    const [size, setSize] = useState(64);
    const [duration, setDuration] = useState(1);
    const [color, setColor] = useState('currentColor');
    const [customColor, setCustomColor] = useState('');
    const [trigger, setTrigger] = useState<AnimatedIconTrigger>('hover');

    const iconRef = useRef<{ startAnimation?: () => void; stopAnimation?: () => void }>(null);
    const colorInputRef = useRef<HTMLInputElement>(null);

    const CloseIcon = iconByName('X');
    const PlayIcon = iconByName('Play');
    const ResetIcon = iconByName('RotateCcw');
    const PlusIcon = iconByName('Plus');
    const Glyph = iconName ? iconByName(iconName) : undefined;

    const replay = () => {
        iconRef.current?.stopAnimation?.();
        requestAnimationFrame(() => {
            iconRef.current?.startAnimation?.();
        });
    };

    const reset = () => {
        setSize(64);
        setDuration(1);
        setColor('currentColor');
        setCustomColor('');
        setTrigger('hover');
        replay();
    };

    const usageCode = iconName ? buildUsageCode(iconName, size, duration, color, trigger) : '';

    return (
        <Dialog open={Boolean(iconName)} onOpenChange={(open) => !open && onClose()} className="max-w-4xl">
            <DialogContent className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-xl shadow-2xl">
                <div className="mb-5 flex items-start justify-between gap-lg">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h2 className="text-xl font-bold text-[var(--text-primary)]">{iconName}</h2>
                            <Badge variant="secondary">Animated</Badge>
                        </div>
                        <p className="mt-xs text-sm text-[var(--text-secondary)]">
                            Tweak size, duration, color, and trigger mode, then copy the snippet.
                        </p>
                    </div>
                    <IconButton size="sm" aria-label="Close icon inspector" onClick={onClose}>
                        {CloseIcon ? <CloseIcon size={16} /> : '×'}
                    </IconButton>
                </div>

                <div className="grid grid-cols-1 gap-xl md:grid-cols-12">
                    {/* Left: Preview Stage, Replay/Reset, ElasticSliders & Dynamic Color */}
                    <div className="flex flex-col gap-lg md:col-span-5">
                        <div className="flex flex-col gap-md">
                            <div
                                onMouseEnter={() => { if (trigger === 'hover') replay(); }}
                                onMouseLeave={() => { if (trigger === 'hover') iconRef.current?.stopAnimation?.(); }}
                                onClick={() => { if (trigger === 'click') replay(); }}
                                className="flex min-h-[200px] cursor-pointer flex-col items-center justify-center gap-md rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] p-xl select-none"
                            >
                                {Glyph && (
                                    <span style={{ color }} className="inline-flex items-center justify-center">
                                        <Glyph
                                            ref={iconRef}
                                            size={size}
                                            duration={duration}
                                            color={color}
                                            trigger={trigger}
                                        />
                                    </span>
                                )}
                                <span className="text-sm text-[var(--text-muted)]">
                                    {trigger === 'hover' && 'Hover here to animate'}
                                    {trigger === 'click' && 'Click here to animate'}
                                    {trigger === 'loop' && 'Looping continuously'}
                                </span>
                            </div>

                            <div className="flex items-center justify-center gap-sm">
                                <Button size="sm" variant="secondary" onClick={replay}>
                                    {PlayIcon && <PlayIcon size={14} className="mr-1.5" />}
                                    Replay
                                </Button>
                                <Button size="sm" variant="outline" onClick={reset}>
                                    {ResetIcon && <ResetIcon size={14} className="mr-1.5" />}
                                    Reset
                                </Button>
                            </div>
                        </div>

                        <div className="space-y-md">
                            <div className="space-y-xs">
                                <div className="flex items-center justify-between text-sm">
                                    <span className="text-[var(--text-secondary)]">Size</span>
                                    <span className="font-mono text-[var(--text-primary)]">{size}px</span>
                                </div>
                                <ElasticSlider
                                    min={16}
                                    max={96}
                                    step={4}
                                    value={size}
                                    onChange={setSize}
                                />
                            </div>

                            <div className="space-y-xs">
                                <div className="flex items-center justify-between text-sm">
                                    <span className="text-[var(--text-secondary)]">Duration</span>
                                    <span className="font-mono text-[var(--text-primary)]">{duration.toFixed(2)}s</span>
                                </div>
                                <ElasticSlider
                                    min={0.3}
                                    max={2.5}
                                    step={0.1}
                                    value={duration}
                                    onChange={setDuration}
                                />
                            </div>

                            <div className="space-y-sm">
                                <div className="flex items-center justify-between text-sm">
                                    <span className="text-[var(--text-secondary)]">Color</span>
                                    <span className="font-mono text-[var(--text-primary)]">{color}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2.5">
                                    {COLOR_OPTIONS.map((option) => {
                                        const active = color === option.value;
                                        return (
                                            <Button
                                                key={option.id}
                                                type="button"
                                                variant="bare"
                                                aria-label={option.label}
                                                title={option.label}
                                                onClick={() => setColor(option.value)}
                                                className={`h-7 w-7 shrink-0 rounded-[var(--radius-full)] border border-[var(--border-color)] ${
                                                    active ? 'ring-2 ring-[var(--accent-color)] ring-offset-2 ring-offset-[var(--bg-secondary)]' : ''
                                                }`}
                                                style={{ backgroundColor: option.swatch }}
                                            />
                                        );
                                    })}
                                    <Button
                                        type="button"
                                        variant="bare"
                                        aria-label="Pick custom color"
                                        title="Pick custom color"
                                        onClick={() => colorInputRef.current?.click()}
                                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-full)] border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] ${
                                            customColor && color === customColor
                                                ? 'ring-2 ring-[var(--accent-color)] ring-offset-2 ring-offset-[var(--bg-secondary)]'
                                                : ''
                                        }`}
                                        style={customColor ? { backgroundColor: customColor } : undefined}
                                    >
                                        {!customColor && (PlusIcon ? <PlusIcon size={14} /> : '+')}
                                    </Button>
                                    <input
                                        ref={colorInputRef}
                                        type="color"
                                        aria-label="Dynamic color picker"
                                        className="sr-only"
                                        onChange={(e) => {
                                            setCustomColor(e.target.value);
                                            setColor(e.target.value);
                                        }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right: Trigger, Install, Import & Usage */}
                    <div className="flex flex-col gap-lg md:col-span-7">
                        <div className="space-y-1.5">
                            <span className="block text-sm font-medium text-[var(--text-secondary)]">Trigger</span>
                            <Tabs
                                variant="segment"
                                size="sm"
                                aria-label="Animation trigger"
                                value={trigger}
                                onChange={(v) => setTrigger(v as AnimatedIconTrigger)}
                                items={[
                                    { id: 'hover', label: 'Hover' },
                                    { id: 'click', label: 'Click' },
                                    { id: 'loop', label: 'Loop' },
                                ]}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <span className="block text-sm font-medium text-[var(--text-secondary)]">Install</span>
                            <CodeBlock language="bash" value="npm i @cluaiz/icon" />
                        </div>

                        <div className="space-y-1.5">
                            <span className="block text-sm font-medium text-[var(--text-secondary)]">Import &amp; usage</span>
                            <CodeBlock language="tsx" value={usageCode} />
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
