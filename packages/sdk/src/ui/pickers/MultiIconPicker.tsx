import { useEffect, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@cluaiz/ui/overlay';
import { X } from '../../icons/lucide';
import { iconByName } from '../../icons/iconByName';
import { IconPicker, type IconPickerProps } from './IconPicker';
import { PickerPopover } from '@cluaiz/ui/overlay';

export interface MultiIconPickerProps extends Omit<IconPickerProps, 'onSelect' | 'value'> {
    /** The saved selection. The picker edits a copy; Done applies it, Cancel drops it. */
    value: string[];
    onChange: (names: string[]) => void;
    /** "popover": a trigger button and a dropdown; "modal": a Dialog. Default popover. */
    presentation?: 'popover' | 'modal';
    /** Modal mode: shown when true. Popover mode: optional control of the popover. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    /** Popover trigger text. Default "Choose icons". */
    label?: string;
}

function Panel({ value, onDone, onCancel, ...pickerProps }: Omit<IconPickerProps, 'onSelect' | 'value'> & { value: string[]; onDone: (names: string[]) => void; onCancel: () => void }) {
    const [draft, setDraft] = useState(value);
    useEffect(() => setDraft(value), [value]);
    const toggle = (name: string) => setDraft(prev => prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]);
    return (
        <div className="flex h-full min-h-0 flex-col">
            <div className="flex shrink-0 flex-wrap items-center gap-xs border-b border-[var(--border-color)]/30 p-sm">
                <span className="px-xs text-sm text-[var(--text-muted)]">{draft.length} selected</span>
                {draft.map(name => {
                    const Icon = iconByName(name);
                    return <span key={name} className="ui-tag ui-tag-active inline-flex items-center gap-xs">
                        {Icon && <Icon className="h-3.5 w-3.5" />}{name}
                        <button type="button" aria-label={`Remove ${name}`} className="cursor-pointer opacity-70 hover:opacity-100" onClick={() => toggle(name)}><X size={12} /></button>
                    </span>;
                })}
            </div>
            <IconPicker {...pickerProps} value={draft} onSelect={toggle} />
            <div className="flex shrink-0 justify-end gap-sm border-t border-[var(--border-color)]/30 p-sm">
                <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
                <Button size="sm" onClick={() => onDone(draft)}>Done</Button>
            </div>
        </div>
    );
}

/** Pick several icons: removable chips, a count, and Done / Cancel, in a popover or a Dialog. */
export function MultiIconPicker({ value, onChange, presentation = 'popover', open, onOpenChange, label = 'Choose icons', ...pickerProps }: MultiIconPickerProps) {
    if (presentation === 'modal') {
        const close = () => onOpenChange?.(false);
        return <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex h-[32rem] w-[26rem] max-w-[calc(100vw-2rem)] flex-col">
                <DialogHeader><DialogTitle>{label}</DialogTitle></DialogHeader>
                <Panel {...pickerProps} value={value} onCancel={close} onDone={names => { onChange(names); close(); }} />
            </DialogContent>
        </Dialog>;
    }
    return <PickerPopover label={label} open={open} onOpenChange={onOpenChange} width={360} height={460}
        triggerClassName="ui-btn ui-btn-outline ui-btn-sm" trigger={<>{label} ({value.length})</>}>
        {close => <Panel {...pickerProps} value={value} onCancel={close} onDone={names => { onChange(names); close(); }} />}
    </PickerPopover>;
}
