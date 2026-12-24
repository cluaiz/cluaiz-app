import {
    FileText,
    HelpCircle,
    Home,
    Info,
    Layers,
    MessageSquare,
    Newspaper,
    Rocket,
    Sparkles,
    Star,
} from 'lucide-react';
import { PickedIcon, type IconEmojiChoice } from '@cluaiz/ui/picker';
import type { WindowPageIcon, WindowPageItem } from '../windowTypes';

const LEGACY_COMPONENTS: Record<WindowPageIcon, typeof Home> = {
    home: Home,
    message: MessageSquare,
    help: HelpCircle,
    form: FileText,
    info: Info,
    news: Newspaper,
    sparkles: Sparkles,
    layers: Layers,
    star: Star,
    rocket: Rocket,
};

const LEGACY_ICON_NAMES: Record<WindowPageIcon, string> = {
    home: 'Home',
    message: 'MessageSquare',
    help: 'HelpCircle',
    form: 'FileText',
    info: 'Info',
    news: 'Newspaper',
    sparkles: 'Sparkles',
    layers: 'Layers',
    star: 'Star',
    rocket: 'Rocket',
};

export const PAGE_ICON_SUGGESTED = [
    'Home',
    'MessageSquare',
    'MessageCircle',
    'HelpCircle',
    'FileText',
    'Info',
    'Sparkles',
    'Star',
    'Rocket',
    'Mail',
    'Phone',
    'Calendar',
    'BookOpen',
    'Layers',
    'ShoppingBag',
    'CreditCard',
    'Headphones',
    'Users',
    'Globe',
    'ShieldCheck',
    'Zap',
    'Newspaper',
    'Heart',
    'Compass',
];

export function getPageIconChoice(page?: WindowPageItem | null): IconEmojiChoice {
    if (!page) return { type: 'icon', value: 'Layers' };
    if (page.iconEmoji) return { type: 'emoji', value: page.iconEmoji };
    if (page.iconName) return { type: 'icon', value: page.iconName };
    return { type: 'icon', value: LEGACY_ICON_NAMES[page.icon] ?? 'Layers' };
}

export function patchFromIconChoice(choice: IconEmojiChoice): Partial<WindowPageItem> {
    if (choice.type === 'emoji') {
        return { iconEmoji: choice.value, iconName: undefined };
    }
    return { iconName: choice.value, iconEmoji: undefined };
}

export function PageGlyph({ page, size = 14 }: { page?: WindowPageItem | null; size?: number }) {
    if (page?.iconEmoji) {
        return (
            <span
                aria-hidden="true"
                className="inline-flex shrink-0 items-center justify-center leading-none"
                style={{ fontSize: `${size}px`, width: `${size}px`, height: `${size}px` }}
            >
                {page.iconEmoji}
            </span>
        );
    }
    const Legacy = LEGACY_COMPONENTS[page?.icon ?? 'layers'] ?? Layers;
    const fallback = <Legacy size={size} aria-hidden="true" />;
    if (page?.iconName) {
        return (
            <span
                className="inline-flex shrink-0 items-center justify-center"
                style={{ width: `${size}px`, height: `${size}px` }}
            >
                <PickedIcon name={page.iconName} fallback={fallback} className="h-full w-full" />
            </span>
        );
    }
    return fallback;
}
