// Animated icons as named exports, so a feature imports only the icons it uses instead of the `Icons` Proxy.
// Each export draws exactly what `Icons.<Name>` returns: the same component, size rule and hover animation.
// Add a name here when a feature needs one; keep it in the same group the Proxy would pick for that name.
import {
    ArrowLeftRightIcon, ArrowUpAZIcon, ArrowUpRightIcon, BlocksIcon, BoldIcon, CalendarDaysIcon, CameraIcon,
    CircleAlertIcon, CircleCheckIcon, CirclePauseIcon, ClockArrowDownIcon, ClockArrowUpIcon, ClockIcon, CloudIcon,
    CpuIcon, ExternalLinkIcon, EyeOffIcon, FilePlusIcon, FolderOpenIcon, FolderPlusIcon, GlobeIcon, HardDriveIcon,
    Heading1Icon, Heading2Icon, HistoryIcon, ItalicIcon, KeyIcon, KeyRoundIcon, ListChecksIcon, ListOrderedIcon,
    MapPinIcon, MinusIcon, MonitorIcon, PaletteIcon, PauseIcon, PlayIcon, PlugIcon, QuoteIcon, RefreshCwIcon,
    SaveIcon, ScrollTextIcon, SettingsIcon, ShieldAlertIcon, ShieldCheckIcon, SparklesIcon, SquareCheckIcon,
    StrikethroughIcon, TableIcon, TerminalIcon, TypeIcon, UnderlineIcon, UploadIcon, UserCheckIcon, ZapIcon,
} from '@animateicons/react/lucide';
import {
    ArrowDownAZ as ArrowDownAZGlyph, ArrowDownWideNarrow as ArrowDownWideNarrowGlyph, Circle as CircleGlyph,
    Columns3 as Columns3Glyph, FileBox as FileBoxGlyph, Heading3 as Heading3Glyph, Loader2 as Loader2Glyph,
    Maximize2 as Maximize2Glyph, Minimize2 as Minimize2Glyph, Rows3 as Rows3Glyph, Smile as SmileGlyph,
} from 'lucide-react';
import {
    createAnimateIconsIcon, withSectionHover, wrapLucideIcon,
    Bot as BotFrames, Plus as PlusFrames, Search as SearchFrames, SlidersHorizontal as SlidersHorizontalFrames, X as XFrames,
} from './index';

export type { IconComponent } from './index';
export { useIconHover } from '@animateicons/react';

// Icons the SDK draws itself (useanimations or bespoke), exported as they are.
export {
    ArrowLeft, ArrowRight, ArrowUpDown, Bell, BookOpen, Box, Boxes, Calendar, Check, ChevronDown, ChevronRight,
    ChevronUp, Clipboard, Code, Copy, Download, Edit3, Eye, FileText, FolderGit2, Image, Info, Layers, LayoutGrid,
    Link, List, Maximize, MessageSquare, MoreHorizontal, MoreVertical, Package, Star, Trash2, Wrench,
} from './index';

// Frame icons that start when the whole button or row is hovered.
export const Bot = withSectionHover(BotFrames);
export const Plus = withSectionHover(PlusFrames);
export const Search = withSectionHover(SearchFrames);
export const SlidersHorizontal = withSectionHover(SlidersHorizontalFrames);
export const X = withSectionHover(XFrames);

// Icons from @animateicons (older Lucide names map to the animated name, as in the Proxy).
export const AlertCircle = createAnimateIconsIcon(CircleAlertIcon);
export const ArrowLeftRight = createAnimateIconsIcon(ArrowLeftRightIcon);
export const ArrowUpAZ = createAnimateIconsIcon(ArrowUpAZIcon);
export const ArrowUpRight = createAnimateIconsIcon(ArrowUpRightIcon);
export const Blocks = createAnimateIconsIcon(BlocksIcon);
export const Bold = createAnimateIconsIcon(BoldIcon);
export const CalendarDays = createAnimateIconsIcon(CalendarDaysIcon);
export const Camera = createAnimateIconsIcon(CameraIcon);
export const CheckCircle2 = createAnimateIconsIcon(CircleCheckIcon);
export const CheckSquare = createAnimateIconsIcon(SquareCheckIcon);
export const Clock = createAnimateIconsIcon(ClockIcon);
export const ClockArrowDown = createAnimateIconsIcon(ClockArrowDownIcon);
export const ClockArrowUp = createAnimateIconsIcon(ClockArrowUpIcon);
export const Cloud = createAnimateIconsIcon(CloudIcon);
export const Cpu = createAnimateIconsIcon(CpuIcon);
export const ExternalLink = createAnimateIconsIcon(ExternalLinkIcon);
export const EyeOff = createAnimateIconsIcon(EyeOffIcon);
export const FilePlus = createAnimateIconsIcon(FilePlusIcon);
export const FolderOpen = createAnimateIconsIcon(FolderOpenIcon);
export const FolderPlus = createAnimateIconsIcon(FolderPlusIcon);
export const Globe = createAnimateIconsIcon(GlobeIcon);
export const HardDrive = createAnimateIconsIcon(HardDriveIcon);
export const Heading1 = createAnimateIconsIcon(Heading1Icon);
export const Heading2 = createAnimateIconsIcon(Heading2Icon);
export const History = createAnimateIconsIcon(HistoryIcon);
export const Italic = createAnimateIconsIcon(ItalicIcon);
export const Key = createAnimateIconsIcon(KeyIcon);
export const KeyRound = createAnimateIconsIcon(KeyRoundIcon);
export const ListChecks = createAnimateIconsIcon(ListChecksIcon);
export const ListOrdered = createAnimateIconsIcon(ListOrderedIcon);
export const MapPin = createAnimateIconsIcon(MapPinIcon);
export const Minus = createAnimateIconsIcon(MinusIcon);
export const Monitor = createAnimateIconsIcon(MonitorIcon);
export const Palette = createAnimateIconsIcon(PaletteIcon);
export const Pause = createAnimateIconsIcon(PauseIcon);
export const PauseCircle = createAnimateIconsIcon(CirclePauseIcon);
export const Play = createAnimateIconsIcon(PlayIcon);
export const Plug = createAnimateIconsIcon(PlugIcon);
export const Quote = createAnimateIconsIcon(QuoteIcon);
export const RefreshCw = createAnimateIconsIcon(RefreshCwIcon);
export const Save = createAnimateIconsIcon(SaveIcon);
export const ScrollText = createAnimateIconsIcon(ScrollTextIcon);
export const Settings2 = createAnimateIconsIcon(SettingsIcon);
export const ShieldAlert = createAnimateIconsIcon(ShieldAlertIcon);
export const ShieldCheck = createAnimateIconsIcon(ShieldCheckIcon);
export const Sparkles = createAnimateIconsIcon(SparklesIcon);
export const Strikethrough = createAnimateIconsIcon(StrikethroughIcon);
export const Table = createAnimateIconsIcon(TableIcon);
export const Terminal = createAnimateIconsIcon(TerminalIcon);
export const Type = createAnimateIconsIcon(TypeIcon);
export const Underline = createAnimateIconsIcon(UnderlineIcon);
export const Upload = createAnimateIconsIcon(UploadIcon);
export const UserCheck = createAnimateIconsIcon(UserCheckIcon);
export const Zap = createAnimateIconsIcon(ZapIcon);

// Static Lucide icons (no animated version): size from the size token or the w-/h- class, stroke 2.
export const ArrowDownAZ = wrapLucideIcon(ArrowDownAZGlyph);
export const ArrowDownWideNarrow = wrapLucideIcon(ArrowDownWideNarrowGlyph);
export const Circle = wrapLucideIcon(CircleGlyph);
export const Columns3 = wrapLucideIcon(Columns3Glyph);
export const FileBox = wrapLucideIcon(FileBoxGlyph);
export const Heading3 = wrapLucideIcon(Heading3Glyph);
export const Loader2 = wrapLucideIcon(Loader2Glyph);
export const Maximize2 = wrapLucideIcon(Maximize2Glyph);
export const Minimize2 = wrapLucideIcon(Minimize2Glyph);
export const Rows3 = wrapLucideIcon(Rows3Glyph);
export const Smile = wrapLucideIcon(SmileGlyph);
