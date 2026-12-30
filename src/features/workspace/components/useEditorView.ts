import { useCallback, useState } from 'react';
import { useEditorSettingsStore } from '../../../store/workspace/useEditorSettingsStore';

export function useEditorView() {
    const { fontSize, minimap, lineNumbers, update } = useEditorSettingsStore();
    const [offset, setOffset] = useState(0);
    const size = Math.min(36, Math.max(8, fontSize + offset));
    const zoom = useCallback((delta: number) => {
        const base = useEditorSettingsStore.getState().fontSize;
        setOffset(old => delta ? Math.min(36, Math.max(8, base + old + delta)) - base : 0);
    }, []);

    const attach = useCallback((editor: import('monaco-editor').editor.IStandaloneCodeEditor) => {
        const node = editor.getDomNode();
        if (!node) return;
        node.dataset.ownZoom = 'true';
        const wheel = (event: WheelEvent) => {
            if (!(event.ctrlKey || event.metaKey) || !event.deltaY) return;
            event.preventDefault();
            event.stopPropagation();
            if (useEditorSettingsStore.getState().mouseWheelZoom) zoom(-Math.sign(event.deltaY));
        };
        node.addEventListener('wheel', wheel, { capture: true, passive: false });
        editor.onDidDispose(() => node.removeEventListener('wheel', wheel, true));
    }, [zoom]);

    return {
        size, attach, zoom, minimap, lineNumbers,
        toggleMap: () => update('minimap', !minimap),
        toggleLines: () => update('lineNumbers', lineNumbers === 'off' ? 'on' : 'off'),
    };
}
