// Notebook icons imported by name, so these files no longer look icons up through the `Icons` Proxy.
// Each export draws exactly what `Icons.<Name>` drew before: same component, size rules and hover animation.
import * as React from 'react';
import {
    ArrowUpRightIcon, BoldIcon, ClockIcon, ExternalLinkIcon, FilePlusIcon, FolderOpenIcon, FolderPlusIcon, HardDriveIcon, Heading1Icon, Heading2Icon,
    HistoryIcon, ItalicIcon, ListOrderedIcon, MinusIcon, PaletteIcon, QuoteIcon, SaveIcon, SparklesIcon, SquareCheckIcon, StrikethroughIcon,
    TableIcon, TypeIcon, UnderlineIcon, UploadIcon,
} from '@animateicons/react/lucide';
import {
    createAnimateIconsIcon, resolveIconSize, useSectionHover,
    Bot as BotFrames, Plus as PlusFrames, Search as SearchFrames, X as XFrames,
} from '../../components/animate-ui/icons';
import { Lucide } from '../../../packages/sdk/src/icons';

export {
    ArrowLeft, BookOpen, Calendar, Check, ChevronDown, ChevronRight, Code, Copy, Download, Edit3, FileText, FolderGit2, Image, Layers,
    LayoutGrid, Link, List, Maximize, MessageSquare, MoreHorizontal, MoreVertical, Star, Trash2,
} from '../../components/animate-ui/icons';

// Same as the Proxy's section-hover wrapper: the frame icons start when the whole button or row is hovered.
function withSectionHover(Comp: React.ComponentType<any>) {
    const Wrapped = React.forwardRef<any, any>((props, ref) => {
        const anchorRef = React.useRef<HTMLSpanElement>(null);
        const [hovered, setHovered] = React.useState<boolean | undefined>(undefined);
        useSectionHover(anchorRef, () => setHovered(true), () => setHovered(false));
        return <span ref={anchorRef} className="contents"><Comp ref={ref} {...props} animate={props.animate ?? hovered} /></span>;
    });
    Wrapped.displayName = `SectionHover(${Comp.displayName || Comp.name || 'Icon'})`;
    return Wrapped;
}

// Same as the Proxy's static lucide wrapper: size from the size token or the w-/h- class, stroke 2.
function staticIcon(Glyph: Lucide.LucideIcon) {
    const Wrapped = React.forwardRef<any, any>(({ size, className = '', strokeWidth = 2, ...rest }, ref) => {
        React.useImperativeHandle(ref, () => ({ startAnimation: () => {}, stopAnimation: () => {} }), []);
        return <Glyph size={resolveIconSize(size, className)} strokeWidth={strokeWidth} className={className} {...rest} />;
    });
    Wrapped.displayName = `PureIcon(${Glyph.displayName || 'Icon'})`;
    return Wrapped;
}

export const Bot = withSectionHover(BotFrames);
export const Plus = withSectionHover(PlusFrames);
export const Search = withSectionHover(SearchFrames);
export const X = withSectionHover(XFrames);

export const ArrowUpRight = createAnimateIconsIcon(ArrowUpRightIcon);
export const Clock = createAnimateIconsIcon(ClockIcon);
export const FilePlus = createAnimateIconsIcon(FilePlusIcon);
export const FolderOpen = createAnimateIconsIcon(FolderOpenIcon);
export const FolderPlus = createAnimateIconsIcon(FolderPlusIcon);
export const HardDrive = createAnimateIconsIcon(HardDriveIcon);
export const History = createAnimateIconsIcon(HistoryIcon);
export const Sparkles = createAnimateIconsIcon(SparklesIcon);
export const Upload = createAnimateIconsIcon(UploadIcon);

export const ArrowDownAZ = staticIcon(Lucide.ArrowDownAZ);
export const ArrowDownWideNarrow = staticIcon(Lucide.ArrowDownWideNarrow);
export const Loader2 = staticIcon(Lucide.Loader2);
export const Heading3 = staticIcon(Lucide.Heading3);
export const Smile = staticIcon(Lucide.Smile);
export const Rows3 = staticIcon(Lucide.Rows3);
export const Columns3 = staticIcon(Lucide.Columns3);

export const Bold = createAnimateIconsIcon(BoldIcon);
export const CheckSquare = createAnimateIconsIcon(SquareCheckIcon);
export const ExternalLink = createAnimateIconsIcon(ExternalLinkIcon);
export const Heading1 = createAnimateIconsIcon(Heading1Icon);
export const Heading2 = createAnimateIconsIcon(Heading2Icon);
export const Italic = createAnimateIconsIcon(ItalicIcon);
export const ListOrdered = createAnimateIconsIcon(ListOrderedIcon);
export const Minus = createAnimateIconsIcon(MinusIcon);
export const Palette = createAnimateIconsIcon(PaletteIcon);
export const Quote = createAnimateIconsIcon(QuoteIcon);
export const Save = createAnimateIconsIcon(SaveIcon);
export const Strikethrough = createAnimateIconsIcon(StrikethroughIcon);
export const Table = createAnimateIconsIcon(TableIcon);
export const Type = createAnimateIconsIcon(TypeIcon);
export const Underline = createAnimateIconsIcon(UnderlineIcon);
