import React from 'react';
import { MermaidDiagram as SdkMermaidDiagram } from '@cluaiz/ui/markdown';
import { themeKey, useThemeStore } from '../../store/ui/useThemeStore';

/** App wrapper: re-renders the SDK diagram when the App theme changes. */
export function MermaidDiagram({ content }: { content: string }) {
    const theme = useThemeStore(themeKey);
    return <SdkMermaidDiagram content={content} themeKey={theme} />;
}
