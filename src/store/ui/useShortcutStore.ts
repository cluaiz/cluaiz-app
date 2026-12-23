import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const DICTATION_SHORTCUT = 'cluaiz:dictation-shortcut';

export interface ShortcutBinding {
    key: string;
    ctrlKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    metaKey: boolean;
}

export type ActionId = 'newChat' | 'privateChat' | 'toggleSidebar' | 'hideSidebar' | 'openLauncher' | 'settingsMenu' | 'closeOverlay'
    | 'pushToTalk' | 'openWork' | 'openLibrary' | 'openModelsTools';

export interface ShortcutItem {
    id: ActionId;
    label: string;
    description: string;
    defaultBinding: ShortcutBinding;
    binding: ShortcutBinding;
}

export const formatBinding = (binding: ShortcutBinding): string => {
    if (!binding.key) return 'Unassigned';
    const parts = [];
    if (binding.ctrlKey) parts.push('Ctrl');
    if (binding.metaKey && !binding.ctrlKey) parts.push('Win/Cmd');
    if (binding.altKey) parts.push('Alt');
    if (binding.shiftKey) parts.push('Shift');
    
    // Capitalize key
    const k = binding.key === ' ' ? 'Space' : binding.key.charAt(0).toUpperCase() + binding.key.slice(1);
    parts.push(k);
    
    return parts.join(' + ');
};

export const parseKeyboardEvent = (e: KeyboardEvent | React.KeyboardEvent): ShortcutBinding => {
    return {
        key: e.key.toLowerCase(),
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        shiftKey: e.shiftKey,
        metaKey: e.metaKey
    };
};

export const bindingsMatch = (b1: ShortcutBinding, b2: ShortcutBinding): boolean => {
    return b1.key === b2.key &&
           b1.ctrlKey === b2.ctrlKey &&
           b1.altKey === b2.altKey &&
           b1.shiftKey === b2.shiftKey &&
           b1.metaKey === b2.metaKey;
};

function shortcut(id: ActionId, label: string, description: string, key: string, ctrlKey = false): ShortcutItem {
    const binding = { key, ctrlKey, altKey: !ctrlKey, shiftKey: !ctrlKey, metaKey: false };
    return { id, label, description, binding, defaultBinding: binding };
}

const pushToTalk = shortcut('pushToTalk', 'Dictate', 'Start or stop the chat microphone.', 'd', true);
const unassigned = { key: '', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false };

const defaultShortcuts: ShortcutItem[] = [
    {
        id: 'newChat',
        label: 'New Chat',
        description: 'Start a new standard chat session.',
        defaultBinding: { key: 'n', ctrlKey: false, altKey: true, shiftKey: false, metaKey: false },
        binding: { key: 'n', ctrlKey: false, altKey: true, shiftKey: false, metaKey: false }
    },
    {
        id: 'privateChat',
        label: 'New Private Chat',
        description: 'Start a new incognito chat session.',
        defaultBinding: { key: 'n', ctrlKey: false, altKey: true, shiftKey: true, metaKey: false },
        binding: { key: 'n', ctrlKey: false, altKey: true, shiftKey: true, metaKey: false }
    },
    {
        id: 'toggleSidebar',
        label: 'Toggle Sidebar',
        description: 'Collapse or expand the left sidebar.',
        defaultBinding: { key: 'b', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false },
        binding: { key: 'b', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false }
    },
    {
        id: 'hideSidebar',
        label: 'Hide Sidebar',
        description: 'Completely hide the left sidebar.',
        defaultBinding: { key: 'b', ctrlKey: true, altKey: false, shiftKey: true, metaKey: false },
        binding: { key: 'b', ctrlKey: true, altKey: false, shiftKey: true, metaKey: false }
    },
    {
        id: 'openLauncher',
        label: 'Open Launcher',
        description: 'Open the global search and command launcher.',
        defaultBinding: { key: 'm', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false },
        binding: { key: 'm', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false }
    },
    {
        id: 'settingsMenu',
        label: 'Settings Menu',
        description: 'Open the application settings.',
        defaultBinding: { key: ',', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false },
        binding: { key: ',', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false }
    },
    {
        id: 'closeOverlay',
        label: 'Close Overlay / Back',
        description: 'Close modals, settings, or go back.',
        defaultBinding: { key: 'escape', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        binding: { key: 'escape', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false }
    },
    pushToTalk,
    shortcut('openWork', 'Open projects', 'Open your projects.', 'w'),
    shortcut('openLibrary', 'Open Library', 'Open your files and media.', 'l'),
    shortcut('openModelsTools', 'Open Models & Tools', 'Open models and tools.', 'm'),
];

function updateBinding(shortcuts: ShortcutItem[], id: ActionId, binding: ShortcutBinding): ShortcutItem[] {
    const previous = shortcuts.find(item => item.id === id)?.binding ?? unassigned;
    return shortcuts.map(item => {
        if (item.id === id) return { ...item, binding };
        if (binding.key && bindingsMatch(item.binding, binding)) {
            const canHold = previous.ctrlKey || previous.altKey || previous.metaKey;
            return { ...item, binding: item.id === 'pushToTalk' && !canHold ? unassigned : previous };
        }
        return item;
    });
}

function restoreBindings(saved: unknown): ShortcutItem[] {
    const stored = (saved as Partial<ShortcutStore> | undefined)?.shortcuts;
    if (!Array.isArray(stored)) return defaultShortcuts;
    const migrating = !stored.some(item => item.id === 'pushToTalk');
    const available = defaultShortcuts.map(item => {
        const previous = stored.find(candidate => candidate.id === item.id)?.binding;
        if (!previous || (migrating && bindingsMatch(previous, pushToTalk.binding))) return item;
        return { ...item, binding: previous };
    });
    // Existing custom bindings take precedence over newly introduced defaults, except the requested mic key.
    const priority = [...available].sort((a, b) => Number(stored.some(item => item.id === b.id)) - Number(stored.some(item => item.id === a.id)));
    if (migrating) {
        priority.splice(priority.indexOf(pushToTalk), 1);
        priority.unshift(pushToTalk);
    }
    const occupied: ShortcutBinding[] = [];
    const restored = new Map(priority.map(item => {
        const binding = occupied.some(previous => bindingsMatch(previous, item.binding)) ? unassigned : item.binding;
        if (binding.key) occupied.push(binding);
        return [item.id, { ...item, binding }];
    }));
    return available.map(item => restored.get(item.id) ?? item);
}

interface ShortcutStore {
    shortcuts: ShortcutItem[];
    updateShortcut: (id: ActionId, newBinding: ShortcutBinding) => void;
    resetShortcut: (id: ActionId) => void;
    resetAllShortcuts: () => void;
    getBindingForAction: (id: ActionId) => ShortcutBinding;
}

export const useShortcutStore = create<ShortcutStore>()(
    persist(
        (set, get) => ({
            shortcuts: defaultShortcuts,
            
            updateShortcut: (id, newBinding) => set((state) => ({
                shortcuts: updateBinding(state.shortcuts, id, newBinding)
            })),
            
            resetShortcut: (id) => set((state) => ({
                shortcuts: updateBinding(state.shortcuts, id, state.shortcuts.find(item => item.id === id)?.defaultBinding ?? unassigned)
            })),
            
            resetAllShortcuts: () => set(() => ({
                shortcuts: defaultShortcuts
            })),
            
            getBindingForAction: (id) => {
                const shortcut = get().shortcuts.find(s => s.id === id);
                return shortcut ? shortcut.binding : defaultShortcuts.find(s => s.id === id)!.defaultBinding;
            }
        }),
        {
            name: 'cluaiz-shortcuts-v2',
            version: 1,
            merge: (saved, current) => ({ ...current, shortcuts: restoreBindings(saved) }),
        }
    )
);
