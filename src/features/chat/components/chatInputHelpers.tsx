export { MenuIcon, formatBytes, getEffortConfig, getEffortColor, PROMPT_EFFORTS, type EffortVisualConfig } from '@cluaiz/ui/chat';
import { openStore } from '../../store/openStore';
import { SECTION_TABS, type StoreSection } from '../../store/storePlace';

export { BASE_DOC_AND_CODE_ACCEPT, VISION_MEDIA_ACCEPT } from '@cluaiz/ui/chat';

/** Opens the Store on its models, connectors, skills or plugins. */
export const openToolkitSection = (section: StoreSection) => openStore({ store: SECTION_TABS[section] });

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
