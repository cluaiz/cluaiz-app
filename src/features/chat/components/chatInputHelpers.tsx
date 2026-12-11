import React from 'react';
import * as AnimateLucide from '@animateicons/react/lucide';
import { Brain, Globe, Telescope, Zap, Sparkles, Flame, Wand2, AlignLeft, AlignJustify } from '../../../../packages/sdk/src/icons/animated/named';
import { createAnimateIconsIcon } from '../../../../packages/sdk/src/icons/animated';
import { navigateTo } from '../../../core/router';
import { findTextRange, flashTextRange } from '../utils/textRange';
import { toolkitSectionUrl, type ToolkitSectionId } from '../../extensions/toolkitNavigation';
import { useToolkitNavStore } from '../../extensions/toolkitStore';


export const BASE_DOC_AND_CODE_ACCEPT = ".pdf,.docx,.doc,.txt,.md,.csv,.json,.toml,.yaml,.yml,.rs,.ts,.tsx,.js,.jsx,.py,.c,.cpp,.h,.go,.html,.css,.sql,.sh,.log";
export const VISION_MEDIA_ACCEPT = ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/*";
export const BANNED_ARCHIVE_OR_BINARY_REGEX = /\.(zip|tar|gz|tgz|rar|7z|bz2|xz|exe|msi|bin|dll|iso|dmg|apk|sys)$/i;

/** Scrolls to and flashes the message or text snippet referenced by a Reply tab. */
export function jumpToReplyTarget(msgIndex: number, textSnippet?: string) {
    const container = (document.querySelector(`[data-message-index="${msgIndex}"]`) as HTMLElement | null) ||
        document.getElementById(`msg-turn-${msgIndex}`);
    if (!container) return;

    const range = textSnippet ? findTextRange(container, textSnippet) : null;
    if (range && flashTextRange(range)) {
        (range.startContainer.parentElement ?? container).scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    container.classList.remove('chat-turn-focused');
    void container.offsetWidth;
    container.classList.add('chat-turn-focused');
    setTimeout(() => container.classList.remove('chat-turn-focused'), 2200);
}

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

const menuIcon = (Icon: React.ComponentType<any>) => {
    const Wrapped = createAnimateIconsIcon(Icon);
    const MenuRowIcon = () => <Wrapped size={16} className="w-4 h-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors" />;
    return MenuRowIcon;
};

export const MenuIcon = {
    Upload: menuIcon(AnimateLucide.CloudUploadIcon),
    Skills: menuIcon(AnimateLucide.LayersIcon),
    Plugins: menuIcon(AnimateLucide.BoxIcon),
    Connectors: menuIcon(AnimateLucide.PlugIcon),
    Thinking: menuIcon(AnimateLucide.BrainIcon),
    Settings: menuIcon(AnimateLucide.SlidersHorizontalIcon),
};

/** Formats attachment byte size for display in composer chips. */
export function formatBytes(bytes?: number | null) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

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

/** Returns the icon component for a built-in composer skill name. */
export const getSkillIcon = (skill: string) => {
    switch (skill) {
        case 'Think Deep': return <Brain className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
        case 'Think Lite': return <Zap className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
        case 'Long Answer': return <AlignJustify className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
        case 'Short Answer': return <AlignLeft className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
        case 'Web Search': return <Globe className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
        case 'Deep Research': return <Telescope className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
        default: return <Sparkles className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
    }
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

export interface EffortVisualConfig {
    label: string;
    Icon: any;
    iconColor: string;
    levelColor: string;
    starOpacity: number;
    particleLimit: number;
    particleSpeed: number;
}

/** Returns visual styling and particle parameters for a reasoning effort level. */
export function getEffortConfig(effortNorm: string): EffortVisualConfig {
    switch (effortNorm) {
        case 'low':
            return {
                label: 'Low', Icon: Zap, iconColor: 'text-[var(--text-muted)]',
                levelColor: 'color-mix(in srgb, var(--text-muted) 85%, transparent)',
                starOpacity: 0.45, particleLimit: 6, particleSpeed: 0.7,
            };
        case 'high':
            return {
                label: 'High', Icon: Sparkles, iconColor: 'text-[var(--accent-color)]',
                levelColor: 'color-mix(in srgb, var(--accent-color) 85%, white 15%)',
                starOpacity: 0.95, particleLimit: 22, particleSpeed: 1.3,
            };
        case 'max':
            return {
                label: 'Max', Icon: Flame, iconColor: 'text-[var(--accent-color)]',
                levelColor: 'var(--accent-color)',
                starOpacity: 1.0, particleLimit: 32, particleSpeed: 1.6,
            };
        case 'auto':
            return {
                label: 'Auto', Icon: Wand2, iconColor: 'text-[var(--accent-color)]',
                levelColor: 'var(--accent-color)',
                starOpacity: 0.65, particleLimit: 10, particleSpeed: 0.85,
            };
        case 'medium':
        default:
            return {
                label: 'Medium', Icon: Brain, iconColor: 'text-[var(--text-primary)]',
                levelColor: 'color-mix(in srgb, var(--accent-color) 55%, var(--text-primary) 45%)',
                starOpacity: 0.75, particleLimit: 14, particleSpeed: 1.0,
            };
    }
}

export const getEffortColor = (eff: string) => {
    const norm = eff.toLowerCase();
    if (norm === 'low') return 'color-mix(in srgb, var(--text-muted) 85%, transparent)';
    if (norm === 'medium') return 'color-mix(in srgb, var(--accent-color) 55%, var(--text-primary) 45%)';
    if (norm === 'high') return 'color-mix(in srgb, var(--accent-color) 85%, white 15%)';
    return 'var(--accent-color)';
};
