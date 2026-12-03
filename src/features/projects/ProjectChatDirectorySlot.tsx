import { useLayoutEffect, useRef } from 'react';
import { create } from 'zustand';
import type { LibrarySortOption } from '../library/types';

interface DirectoryFilter {
    projectId: string;
    query: string;
    sort: LibrarySortOption;
}

// SidebarContent owns the row gestures, context menu, label editor and bulk actions.
// Let it render the same directory rows into the currently open project.
export const useProjectChatDirectorySlot = create<{ slot: (DirectoryFilter & { node: HTMLDivElement }) | null }>(() => ({ slot: null }));

export function ProjectChatDirectorySlot({ projectId, query, sort }: DirectoryFilter) {
    const ref = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const node = ref.current;
        if (!node) return;
        useProjectChatDirectorySlot.setState({ slot: { node, projectId, query, sort } });
        return () => {
            if (useProjectChatDirectorySlot.getState().slot?.node === node) useProjectChatDirectorySlot.setState({ slot: null });
        };
    }, [projectId, query, sort]);
    return <div ref={ref} aria-label="Project chats" className="space-y-0.5" />;
}
