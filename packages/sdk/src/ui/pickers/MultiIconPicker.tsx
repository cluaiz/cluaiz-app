import { useEffect, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Dialog } from '@cluaiz/ui/overlay';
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

/** The saved selection as an editable copy: Done applies it, Cancel drops it. Reset when the saved value changes. */
function useDraft(value: string[]) {
    const [draft, setDraft] = useState(value);
    useEffect(() => setDraft(value), [value]);
    const toggle = (name: string) => setDraft(prev => prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]);
    return { draft, setDraft, toggle };
}

type PanelProps = Omit<IconPickerProps, 'onSelect' | 'value'> & {
    draft: string[];
    toggle: (name: string) => void;
    /** The popover draws its own Cancel and Done; the modal uses the Dialog's footer. */
    footer?: { onDone: () => void; onCancel: () => void };
};

function Panel({ draft, toggle, footer, ...pickerProps }: PanelProps) {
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
            {footer && <div className="flex shrink-0 justify-end gap-sm border-t border-[var(--border-color)]/30 p-sm">
                <Button variant="ghost" size="sm" onClick={footer.onCancel}>Cancel</Button>
                <Button size="sm" onClick={footer.onDone}>Done</Button>
            </div>}
        </div>
    );
}

/** The popover body: its own draft (dropped when the popover closes) and its own Cancel and Done. */
function PopoverPanel({ value, onDone, onCancel, ...pickerProps }: Omit<IconPickerProps, 'onSelect' | 'value'> & { value: string[]; onDone: (names: string[]) => void; onCancel: () => void }) {
    const { draft, toggle } = useDraft(value);
    return <Panel {...pickerProps} draft={draft} toggle={toggle} footer={{ onCancel, onDone: () => onDone(draft) }} />;
}

/** The modal: the Panel inside the one Dialog, with Cancel and Done in the Dialog's footer. */
function ModalPicker({ value, onChange, open, onOpenChange, label, ...pickerProps }: Omit<MultiIconPickerProps, 'presentation'> & { label: string }) {
    const { draft, setDraft, toggle } = useDraft(value);
    useEffect(() => { if (open) setDraft(value); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
    const close = () => onOpenChange?.(false);
    return <Dialog open={Boolean(open)} onClose={close} size="md" title={label} className="h-[32rem]"
        scrollBody={false} bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        actions={[
            { label: 'Cancel', variant: 'ghost', onClick: close },
            { label: 'Done', onClick: () => { onChange(draft); close(); } },
        ]}>
        <Panel {...pickerProps} draft={draft} toggle={toggle} />
    </Dialog>;
}

/** Pick several icons: removable chips, a count, and Done / Cancel, in a popover or inside the one Dialog. */
export function MultiIconPicker({ value, onChange, presentation = 'popover', open, onOpenChange, label = 'Choose icons', ...pickerProps }: MultiIconPickerProps) {
    if (presentation === 'modal') {
        return <ModalPicker {...pickerProps} value={value} onChange={onChange} open={open} onOpenChange={onOpenChange} label={label} />;
    }
    return <PickerPopover label={label} open={open} onOpenChange={onOpenChange} width={360} height={460}
        triggerClassName="ui-btn ui-btn-outline ui-btn-sm" trigger={<>{label} ({value.length})</>}>
        {close => <PopoverPanel {...pickerProps} value={value} onCancel={close} onDone={names => { onChange(names); close(); }} />}
    </PickerPopover>;
}
