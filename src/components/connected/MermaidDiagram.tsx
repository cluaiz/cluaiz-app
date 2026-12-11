import React from 'react';
import { MermaidDiagram as SdkMermaidDiagram } from '../../../packages/sdk/src/ui/markdown/MermaidDiagram';
import { useThemeStore } from '../../store/ui/useThemeStore';

/** App wrapper: re-renders the SDK diagram when the App theme changes. */
export function MermaidDiagram({ content }: { content: string }) {
    const theme = useThemeStore(state => state.theme);
    return <SdkMermaidDiagram content={content} themeKey={theme} />;
}
