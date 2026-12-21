import { useState } from 'react';
import { Dialog } from '@cluaiz/ui/overlay';
import { Input, TextArea } from '@cluaiz/ui/input';
import { IconEmojiPickerButton, type IconEmojiChoice } from '@cluaiz/ui/picker';
import { toCssPx } from '@cluaiz/ui/utils';

/** A group's icon (the App's icon and emoji picker), name and description: asked when cards are grouped, and on a double-click of the
 * group's title bar */
export function GroupDialog({ title, action, name, description = '', icon, note, problem, onDone, onClose }: {
    title: string; action: string; name: string; description?: string; icon?: IconEmojiChoice; note: string;
    problem: (to: string) => string | null; onDone: (name: string, icon?: IconEmojiChoice, description?: string) => void; onClose: () => void;
}) {
    const [value, setValue] = useState(name);
    const [about, setAbout] = useState(description);
    const [choice, setChoice] = useState<IconEmojiChoice | undefined>(icon);
    const clean = value.trim(), error = clean ? problem(clean) : 'Type a name';
    return <Dialog open onClose={onClose} size="sm" title={title} onSubmit={() => { if (!error) onDone(clean, choice, about.trim()); }}
        actions={[{ label: 'Cancel', variant: 'ghost', onClick: onClose }, { label: action, type: 'submit', disabled: Boolean(error) }]}>
        <div className="space-y-md">
            <div className="flex items-center gap-md">
                <IconEmojiPickerButton value={choice} onChange={setChoice} toCssPx={toCssPx} size="md" />
                <div className="flex-1">
                    <Input autoFocus onFocus={event => event.currentTarget.select()} value={value} onChange={event => setValue(event.target.value)}
                        aria-label="Group name" error={clean === name ? undefined : error ?? undefined} />
                </div>
            </div>
            <TextArea value={about} onChange={event => setAbout(event.target.value)} aria-label="Group description" placeholder="What this group does (optional)" minRows={2} maxRows={5} autoResize />
            <p className="text-sm text-[var(--text-muted)]">{note}</p>
        </div>
    </Dialog>;
}
