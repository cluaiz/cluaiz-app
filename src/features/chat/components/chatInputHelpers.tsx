import React from 'react';
export { MenuIcon, formatBytes, getEffortConfig, getEffortColor, PROMPT_EFFORTS, type EffortVisualConfig } from '@cluaiz/ui/chat';
import { navigateTo } from '../../../core/router';
import { toolkitSectionUrl, type ToolkitSectionId } from '../../extensions/toolkitNavigation';
import { useToolkitNavStore } from '../../extensions/toolkitStore';


export { BASE_DOC_AND_CODE_ACCEPT, VISION_MEDIA_ACCEPT } from '@cluaiz/ui/chat';

/** Opens a Toolkit section with its own sidebar, updating URL and store first. */
export function openToolkitSection(section: ToolkitSectionId) {
    window.history.pushState(window.history.state, '', toolkitSectionUrl(section, window.location.href));
    useToolkitNavStore.getState().setActiveSection(section);
    navigateTo({ view: 'toolkit' });
    window.dispatchEvent(new CustomEvent('toolkit-section-change', { detail: { section } }));
}

/** Renders an inline SVG icon string from a backend tool or falls back to a default icon. */
export const DynamicToolIcon: React.FC<{ iconSvg?: string | null; fallback: React.ReactNode; className?: string }> = ({
    iconSvg,
    fallback,
    className = "w-3.5 h-3.5",
}) => {
    if (iconSvg) {
        return (
            <span
                className={`inline-flex items-center justify-center shrink-0 ${className} [&>svg]:w-full [&>svg]:h-full [&>svg]:max-w-full [&>svg]:max-h-full`}
                dangerouslySetInnerHTML={{ __html: iconSvg }}
            />
        );
    }
    return <>{fallback}</>;
};

/** Formats raw model identifiers into readable full and short display names. */
export const formatModelName = (rawFilename: string) => {
    if (!rawFilename) return { fullName: 'Unknown Model', shortName: 'Unknown' };
    const parts = rawFilename.split(':');
    const formatString = (str: string) => {
        const name = str.replace(/[-_]/g, ' ');
        return name.split(' ').map(word => {
            if (!word) return '';
            if (word.toLowerCase() === 'r1') return 'R1';
            if (word.match(/^[e]?\d+(\.\d+)?b$/i)) return word.toUpperCase();
            if (word.match(/^v\d+$/i)) return word.toUpperCase();
            return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
        }).join(' ');
    };

    const shortName = formatString(parts[0] || 'Unknown');
    let fullName = shortName;
    if (parts.length > 1) {
        const paramStr = parts[1].toLowerCase();
        if (paramStr !== 'unknown' && paramStr !== 'gguf' && paramStr !== 'onnx' && !paramStr.match(/^[qf]\d+/)) {
            fullName = `${shortName} ${formatString(parts[1])}`;
        }
    }
    return { fullName, shortName: fullName };
};

/** Checks installed model metadata or known vision model IDs for image-input support. */
export const checkModelVisionSupport = (modelId: string, map?: Record<string, any>): boolean => {
    if (!modelId) return false;
    if (map && map[modelId]) {
        const detail = map[modelId];
        if (detail.metadata?.capabilities?.vision === true) return true;
        if (detail.extra_files?.some((f: string) => f.toLowerCase().includes('mmproj'))) return true;
        if (detail.supported_tasks?.includes('vision')) return true;
        if (detail.metadata?.inputs?.some((i: any) => (i.type === 'image' || i.type === 'vision') && i.available === true)) return true;
    }
    const lower = modelId.toLowerCase();
    if (lower.includes('-vl') || lower.includes('-vision') || lower.includes('llava') || lower.includes('qwen2-vl') || lower.includes('minicpm-v')) {
        return true;
    }
    return false;
};
