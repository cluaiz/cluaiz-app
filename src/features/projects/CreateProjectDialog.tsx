import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/Dialog';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useChatProjectsStore } from '../../store/chat/useChatProjectsStore';
import { useChatStore } from '../../store/chat/useChatStore';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { pushViewRoute } from '../../core/router';
import { ProjectIconPicker } from './ProjectIcons';

/**
 * The "New project" modal. It asks only for an icon, a name and an optional goal; files and
 * instructions are added later on the project page. Open/closed state is the store's
 * `isCreatingProject`, so any button can open it with `startCreatingProject()`.
 */
export const CreateProjectDialog: React.FC = () => {
    const open = useChatProjectsStore((s) => s.isCreatingProject);
    const createProject = useChatProjectsStore((s) => s.createProject);
    const cancelCreatingProject = useChatProjectsStore((s) => s.cancelCreatingProject);

    const [name, setName] = useState('');
    const [iconName, setIconName] = useState('Folder');
    const [description, setDescription] = useState('');

    useEffect(() => {
        if (!open) return;
        setName('');
        setIconName('Folder');
        setDescription('');
    }, [open]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;
        createProject({ name: trimmed, iconName, description: description.trim() });
        // The new project opens on its own page, with no other chat in front of it
        useLayoutStore.getState().setActiveView('chat');
        pushViewRoute('chat');
        void useChatStore.getState().switchSession(null);
    };

    return (
        <Dialog open={open} onOpenChange={(next) => !next && cancelCreatingProject()}>
            <DialogContent className="p-6 max-w-md bg-[var(--bg-secondary)]">
                <form
                    onSubmit={submit}
                    onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); cancelCreatingProject(); } }}
                >
                    <DialogHeader>
                        <DialogTitle className="text-sm font-bold">New project</DialogTitle>
                        <p className="text-xs text-[var(--text-muted)]">
                            Group chats that share files and instructions. You can add those after creating it.
                        </p>
                    </DialogHeader>

                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <ProjectIconPicker value={iconName} onChange={setIconName} size="md" />
                            <Input
                                autoFocus
                                required
                                aria-label="Project name"
                                sizeVariant="lg"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Project name"
                                maxLength={80}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="project-goal" className="text-px-11 font-semibold text-[var(--text-muted)]">
                                What are you working on? <span className="font-normal">(optional)</span>
                            </label>
                            <textarea
                                id="project-goal"
                                rows={3}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="e.g. Writing the launch post and replying to feedback"
                                className="ui-input !h-auto !py-2 text-xs leading-relaxed resize-none custom-scrollbar"
                            />
                        </div>
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="ghost" size="sm" onClick={cancelCreatingProject}>
                            Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={!name.trim()}>
                            Create project
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};
