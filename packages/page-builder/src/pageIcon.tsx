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
import { ICON_NAMES, PickedIcon } from '@cluaiz/ui/picker';
import type { BuilderPageIcon, BuilderPage } from './types';

const LEGACY_COMPONENTS: Record<BuilderPageIcon, typeof Home> = {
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

const LEGACY_ICON_NAMES: Record<BuilderPageIcon, string> = {
    home: 'House',
    message: 'MessageSquare',
    help: 'CircleQuestionMark',
    form: 'FileText',
    info: 'Info',
    news: 'FileText',
    sparkles: 'Sparkles',
    layers: 'Layers',
    star: 'Star',
    rocket: 'Rocket',
};

export const PAGE_ICON_SUGGESTED = [
    'House',
    'MessageSquare',
    'MessageCircle',
    'CircleQuestionMark',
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
    'Heart',
    'Compass',
];

/** The picked name, when the set has it. Older files hold names it does not have ('Home'); they get the page's own icon. */
function knownIconName(page?: BuilderPage | null): string | undefined {
    return page?.iconName && ICON_NAMES.includes(page.iconName) ? page.iconName : undefined;
}

export function getPageIconName(page?: BuilderPage | null): string {
    if (!page) return 'Layers';
    return knownIconName(page) ?? LEGACY_ICON_NAMES[page.icon] ?? 'Layers';
}

export function PageGlyph({ page, size = 14 }: { page?: BuilderPage | null; size?: number }) {
    const Legacy = LEGACY_COMPONENTS[page?.icon ?? 'layers'] ?? Layers;
    const picked = knownIconName(page);
    if (picked) {
        return (
            <span
                className="inline-flex shrink-0 items-center justify-center"
                style={{ width: `${size}px`, height: `${size}px` }}
            >
                <PickedIcon name={picked} fallback={null} className="h-full w-full" />
            </span>
        );
    }
    return <Legacy size={size} aria-hidden="true" />;
}
