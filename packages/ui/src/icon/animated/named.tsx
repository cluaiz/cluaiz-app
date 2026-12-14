// Animated icons as named exports, so a feature imports only the icons it uses instead of the `Icons` Proxy.
// Each export draws exactly what `Icons.<Name>` returns: the same component, size rule and hover animation.
// Add a name here when a feature needs one; keep it in the same group the Proxy would pick for that name.
import {
    AlignJustifyIcon, AlignLeftIcon, AppWindowIcon, ArrowLeftRightIcon, ArrowUpAZIcon, ArrowUpRightIcon,
    BellRingIcon, BlocksIcon, BoldIcon, BrainIcon, BugIcon, Building2Icon, CalendarClockIcon, CalendarDaysIcon,
    CalendarXIcon, CameraIcon, CheckIcon as AnimatedCheckIcon, ChevronsUpDownIcon, CircleAlertIcon,
    CircleCheckIcon, CirclePauseIcon, CircleUserRoundIcon, CircleXIcon, ClapperboardIcon, ClockArrowDownIcon,
    ClockArrowUpIcon, ClockIcon, CloudIcon, CodeXmlIcon, CommandIcon, ContrastIcon, CornerDownLeftIcon,
    CornerDownRightIcon, CpuIcon, DatabaseIcon, ExternalLinkIcon, EyeOffIcon, FileCodeIcon, FilePlusIcon,
    FileUpIcon, FlameIcon, FoldVerticalIcon, FolderIcon, FolderMinusIcon, FolderOpenIcon, FolderPlusIcon,
    FolderTreeIcon, GhostIcon, GlobeIcon, GripVerticalIcon, HandIcon, HardDriveIcon, Heading1Icon, Heading2Icon,
    HistoryIcon, HourglassIcon, InboxIcon, ItalicIcon, KeyIcon, KeyRoundIcon, KeyboardIcon, LanguagesIcon,
    LayoutDashboardIcon, ListChecksIcon, ListOrderedIcon, LockOpenIcon, LogOutIcon, MapIcon, MapPinIcon,
    MessageCircleIcon, MessageSquarePlusIcon, MessagesSquareIcon, MicIcon, MinusIcon, MonitorIcon, MusicIcon,
    NetworkIcon, PaletteIcon, PanelLeftIcon, PauseIcon, PinIcon, PinOffIcon, PlayIcon, PlugIcon, PowerIcon,
    QuoteIcon, RadarIcon, RadioIcon, RedoIcon, RefreshCwIcon, RepeatIcon, ReplyIcon, SaveIcon, ScissorsIcon,
    ScrollTextIcon, ServerIcon, SettingsIcon, ShieldAlertIcon, ShieldCheckIcon, ShieldIcon, SkipForwardIcon,
    SlidersHorizontalIcon, SmartphoneIcon, SparklesIcon, SquareCheckIcon, StrikethroughIcon, SunDimIcon,
    SunMoonIcon, TableIcon, TabletIcon, TelescopeIcon, TerminalIcon, TimerIcon, TriangleAlertIcon, TypeIcon,
    UnderlineIcon, UndoIcon, UploadIcon, UserCheckIcon, UsersIcon, VideoIcon, Volume2Icon, VolumeXIcon,
    WandSparklesIcon, WebhookIcon, WifiOffIcon, WorkflowIcon, WrapTextIcon, ZapIcon, ZoomInIcon, ZoomOutIcon,
    AudioLinesIcon, BellOffIcon, CatIcon, CheckCheckIcon, CoffeeIcon, FileImageIcon, FlagIcon, FolderXIcon,
    HashIcon, LightbulbIcon, MicOffIcon, PanelLeftCloseIcon, PanelLeftOpenIcon, PhoneIcon, PlaneIcon, StarOffIcon,
    StoreIcon, TagIcon, UserIcon,
} from '@animateicons/react/lucide';
import {
    ArchiveRestore as ArchiveRestoreGlyph, ArrowDownAZ as ArrowDownAZGlyph,
    ArrowDownWideNarrow as ArrowDownWideNarrowGlyph, Braces as BracesGlyph, Circle as CircleGlyph,
    CircleSlash as CircleSlashGlyph, Columns3 as Columns3Glyph, FileBox as FileBoxGlyph,
    FolderInput as FolderInputGlyph, Heading3 as Heading3Glyph, Loader2 as Loader2Glyph,
    Maximize2 as Maximize2Glyph, Minimize2 as Minimize2Glyph, OctagonX as OctagonXGlyph, PowerOff as PowerOffGlyph,
    Rows3 as Rows3Glyph, Smile as SmileGlyph, Split as SplitGlyph, Square as SquareGlyph,
    Variable as VariableGlyph, ZapOff as ZapOffGlyph, CaseSensitive as CaseSensitiveGlyph,
    ChevronsDownUp as ChevronsDownUpGlyph, Columns2 as Columns2Glyph, Crosshair as CrosshairGlyph,
    FolderUp as FolderUpGlyph, GripHorizontal as GripHorizontalGlyph, Link2 as Link2Glyph,
    PlayCircle as PlayCircleGlyph, Rows2 as Rows2Glyph, BrainCircuit as BrainCircuitGlyph,
    ServerOff as ServerOffGlyph, Dna as DnaGlyph, PanelRight as PanelRightGlyph, ALargeSmall as ALargeSmallGlyph,
    Binary as BinaryGlyph, Edit2 as Edit2Glyph, MessageCircleWarning as MessageCircleWarningGlyph,
} from 'lucide-react';
import {
    createAnimateIconsIcon, withSectionHover, wrapLucideIcon,
    Bot as BotFrames, Plus as PlusFrames, Search as SearchFrames, SlidersHorizontal as SlidersHorizontalFrames, X as XFrames,
} from './index';

export { createAnimateIconsIcon };
export type { IconComponent } from './index';
export { useIconHover } from '@animateicons/react';
export { useSectionHover } from './index';

// Icons the SDK draws itself (useanimations or bespoke), exported as they are.
export {
    Activity, Archive, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, Bell, BookOpen, Bookmark, Box, Boxes,
    Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clipboard, Code, Code2, Copy, Download,
    Edit3, Eye, FileCode, FileText, FolderGit2, GitBranch, Image, Info, Layers, LayoutGrid, Link, List, Lock,
    Maximize, MessageSquare, MoreHorizontal, MoreVertical, Package, Pencil, RotateCcw, RotateCw, Send, Star,
    Trash2, Wrench, Moon, Settings, Heart,
    Filter, Sun, Home, HelpCircle, Mail,
} from './index';

// Frame icons that start when the whole button or row is hovered.
export const Bot = withSectionHover(BotFrames);
export const Plus = withSectionHover(PlusFrames);
export const Search = withSectionHover(SearchFrames);
export const SlidersHorizontal = withSectionHover(SlidersHorizontalFrames);
export const X = withSectionHover(XFrames);

// Icons from @animateicons (older Lucide names map to the animated name, as in the Proxy).
export const AlertCircle = createAnimateIconsIcon(CircleAlertIcon);
export const AlignJustify = createAnimateIconsIcon(AlignJustifyIcon);
export const AlignLeft = createAnimateIconsIcon(AlignLeftIcon);
export const ArrowLeftRight = createAnimateIconsIcon(ArrowLeftRightIcon);
export const ArrowUpAZ = createAnimateIconsIcon(ArrowUpAZIcon);
export const ArrowUpRight = createAnimateIconsIcon(ArrowUpRightIcon);
export const Blocks = createAnimateIconsIcon(BlocksIcon);
export const Bold = createAnimateIconsIcon(BoldIcon);
export const Brain = createAnimateIconsIcon(BrainIcon);
export const CalendarClock = createAnimateIconsIcon(CalendarClockIcon);
export const CalendarDays = createAnimateIconsIcon(CalendarDaysIcon);
export const Camera = createAnimateIconsIcon(CameraIcon);
export const CheckCircle2 = createAnimateIconsIcon(CircleCheckIcon);
export const CheckIcon = createAnimateIconsIcon(AnimatedCheckIcon);
export const CheckSquare = createAnimateIconsIcon(SquareCheckIcon);
export const CircleAlert = createAnimateIconsIcon(CircleAlertIcon);
export const Clock = createAnimateIconsIcon(ClockIcon);
export const Clock3 = createAnimateIconsIcon(ClockIcon);
export const ClockArrowDown = createAnimateIconsIcon(ClockArrowDownIcon);
export const ClockArrowUp = createAnimateIconsIcon(ClockArrowUpIcon);
export const Cloud = createAnimateIconsIcon(CloudIcon);
export const CodeXml = createAnimateIconsIcon(CodeXmlIcon);
export const CornerDownLeft = createAnimateIconsIcon(CornerDownLeftIcon);
export const CornerDownRight = createAnimateIconsIcon(CornerDownRightIcon);
export const Cpu = createAnimateIconsIcon(CpuIcon);
export const ExternalLink = createAnimateIconsIcon(ExternalLinkIcon);
export const EyeOff = createAnimateIconsIcon(EyeOffIcon);
export const FileCode2 = createAnimateIconsIcon(FileCodeIcon);
export const FilePlus = createAnimateIconsIcon(FilePlusIcon);
export const Film = createAnimateIconsIcon(ClapperboardIcon);
export const Flame = createAnimateIconsIcon(FlameIcon);
export const Folder = createAnimateIconsIcon(FolderIcon);
export const FolderOpen = createAnimateIconsIcon(FolderOpenIcon);
export const FolderPlus = createAnimateIconsIcon(FolderPlusIcon);
export const Ghost = createAnimateIconsIcon(GhostIcon);
export const Globe = createAnimateIconsIcon(GlobeIcon);
export const Hand = createAnimateIconsIcon(HandIcon);
export const HardDrive = createAnimateIconsIcon(HardDriveIcon);
export const Heading1 = createAnimateIconsIcon(Heading1Icon);
export const Heading2 = createAnimateIconsIcon(Heading2Icon);
export const History = createAnimateIconsIcon(HistoryIcon);
export const Hourglass = createAnimateIconsIcon(HourglassIcon);
export const Inbox = createAnimateIconsIcon(InboxIcon);
export const Italic = createAnimateIconsIcon(ItalicIcon);
export const Key = createAnimateIconsIcon(KeyIcon);
export const KeyRound = createAnimateIconsIcon(KeyRoundIcon);
export const LayoutDashboard = createAnimateIconsIcon(LayoutDashboardIcon);
export const ListChecks = createAnimateIconsIcon(ListChecksIcon);
export const ListOrdered = createAnimateIconsIcon(ListOrderedIcon);
export const Map = createAnimateIconsIcon(MapIcon);
export const MapPin = createAnimateIconsIcon(MapPinIcon);
export const Mic = createAnimateIconsIcon(MicIcon);
export const Minus = createAnimateIconsIcon(MinusIcon);
export const Monitor = createAnimateIconsIcon(MonitorIcon);
export const Music = createAnimateIconsIcon(MusicIcon);
export const Palette = createAnimateIconsIcon(PaletteIcon);
export const Pause = createAnimateIconsIcon(PauseIcon);
export const PauseCircle = createAnimateIconsIcon(CirclePauseIcon);
export const Pin = createAnimateIconsIcon(PinIcon);
export const Play = createAnimateIconsIcon(PlayIcon);
export const Plug = createAnimateIconsIcon(PlugIcon);
export const Power = createAnimateIconsIcon(PowerIcon);
export const Quote = createAnimateIconsIcon(QuoteIcon);
export const Radar = createAnimateIconsIcon(RadarIcon);
export const Radio = createAnimateIconsIcon(RadioIcon);
export const Redo2 = createAnimateIconsIcon(RedoIcon);
export const RefreshCw = createAnimateIconsIcon(RefreshCwIcon);
export const Repeat = createAnimateIconsIcon(RepeatIcon);
export const Reply = createAnimateIconsIcon(ReplyIcon);
export const Save = createAnimateIconsIcon(SaveIcon);
export const ScrollText = createAnimateIconsIcon(ScrollTextIcon);
export const Server = createAnimateIconsIcon(ServerIcon);
export const Settings2 = createAnimateIconsIcon(SettingsIcon);
export const Shield = createAnimateIconsIcon(ShieldIcon);
export const ShieldAlert = createAnimateIconsIcon(ShieldAlertIcon);
export const ShieldCheck = createAnimateIconsIcon(ShieldCheckIcon);
export const SkipForward = createAnimateIconsIcon(SkipForwardIcon);
export const Sparkles = createAnimateIconsIcon(SparklesIcon);
export const Strikethrough = createAnimateIconsIcon(StrikethroughIcon);
export const Table = createAnimateIconsIcon(TableIcon);
export const Telescope = createAnimateIconsIcon(TelescopeIcon);
export const Terminal = createAnimateIconsIcon(TerminalIcon);
export const Timer = createAnimateIconsIcon(TimerIcon);
export const TriangleAlert = createAnimateIconsIcon(TriangleAlertIcon);
export const Type = createAnimateIconsIcon(TypeIcon);
export const Underline = createAnimateIconsIcon(UnderlineIcon);
export const Undo2 = createAnimateIconsIcon(UndoIcon);
export const Upload = createAnimateIconsIcon(UploadIcon);
export const UserCheck = createAnimateIconsIcon(UserCheckIcon);
export const Video = createAnimateIconsIcon(VideoIcon);
export const Wand2 = createAnimateIconsIcon(WandSparklesIcon);
export const Webhook = createAnimateIconsIcon(WebhookIcon);
export const WifiOff = createAnimateIconsIcon(WifiOffIcon);
export const Workflow = createAnimateIconsIcon(WorkflowIcon);
export const XCircle = createAnimateIconsIcon(CircleXIcon);
export const Zap = createAnimateIconsIcon(ZapIcon);
export const Building2 = createAnimateIconsIcon(Building2Icon);
export const ChevronsUpDown = createAnimateIconsIcon(ChevronsUpDownIcon);
export const CircleUserRound = createAnimateIconsIcon(CircleUserRoundIcon);
export const Command = createAnimateIconsIcon(CommandIcon);
export const Database = createAnimateIconsIcon(DatabaseIcon);
export const FileUp = createAnimateIconsIcon(FileUpIcon);
export const FolderMinus = createAnimateIconsIcon(FolderMinusIcon);
export const GripVertical = createAnimateIconsIcon(GripVerticalIcon);
export const LogOut = createAnimateIconsIcon(LogOutIcon);
export const MessageSquarePlus = createAnimateIconsIcon(MessageSquarePlusIcon);
export const Network = createAnimateIconsIcon(NetworkIcon);
export const PinOff = createAnimateIconsIcon(PinOffIcon);
export const Scissors = createAnimateIconsIcon(ScissorsIcon);
export const Sliders = createAnimateIconsIcon(SlidersHorizontalIcon);
export const Smartphone = createAnimateIconsIcon(SmartphoneIcon);
export const Tablet = createAnimateIconsIcon(TabletIcon);
export const Users = createAnimateIconsIcon(UsersIcon);
export const Volume2 = createAnimateIconsIcon(Volume2Icon);
export const WrapText = createAnimateIconsIcon(WrapTextIcon);
export const ZoomIn = createAnimateIconsIcon(ZoomInIcon);
export const ZoomOut = createAnimateIconsIcon(ZoomOutIcon);
export const CalendarX = createAnimateIconsIcon(CalendarXIcon);
export const BellRing = createAnimateIconsIcon(BellRingIcon);
export const VolumeX = createAnimateIconsIcon(VolumeXIcon);
export const AlertTriangle = createAnimateIconsIcon(TriangleAlertIcon);
export const AppWindow = createAnimateIconsIcon(AppWindowIcon);
export const MessagesSquare = createAnimateIconsIcon(MessagesSquareIcon);
export const FolderTree = createAnimateIconsIcon(FolderTreeIcon);
export const LockOpen = createAnimateIconsIcon(LockOpenIcon);
export const Bug = createAnimateIconsIcon(BugIcon);
export const MessageCircle = createAnimateIconsIcon(MessageCircleIcon);
export const Keyboard = createAnimateIconsIcon(KeyboardIcon);
export const Languages = createAnimateIconsIcon(LanguagesIcon);
export const SunMoon = createAnimateIconsIcon(SunMoonIcon);
export const PanelLeft = createAnimateIconsIcon(PanelLeftIcon);
export const FoldVertical = createAnimateIconsIcon(FoldVerticalIcon);
export const Contrast = createAnimateIconsIcon(ContrastIcon);
export const SunDim = createAnimateIconsIcon(SunDimIcon);
export const Store = createAnimateIconsIcon(StoreIcon);
export const PanelLeftClose = createAnimateIconsIcon(PanelLeftCloseIcon);
export const PanelLeftOpen = createAnimateIconsIcon(PanelLeftOpenIcon);
export const CheckCheck = createAnimateIconsIcon(CheckCheckIcon);
export const FileImage = createAnimateIconsIcon(FileImageIcon);
export const AudioLines = createAnimateIconsIcon(AudioLinesIcon);
export const BellOff = createAnimateIconsIcon(BellOffIcon);
export const FolderX = createAnimateIconsIcon(FolderXIcon);
export const Tag = createAnimateIconsIcon(TagIcon);
export const Cat = createAnimateIconsIcon(CatIcon);
export const Coffee = createAnimateIconsIcon(CoffeeIcon);
export const Flag = createAnimateIconsIcon(FlagIcon);
export const Hash = createAnimateIconsIcon(HashIcon);
export const Lightbulb = createAnimateIconsIcon(LightbulbIcon);
export const Plane = createAnimateIconsIcon(PlaneIcon);
export const User = createAnimateIconsIcon(UserIcon);
export const Phone = createAnimateIconsIcon(PhoneIcon);
export const StarOff = createAnimateIconsIcon(StarOffIcon);
export const MicOff = createAnimateIconsIcon(MicOffIcon);

// Static Lucide icons (no animated version): size from the size token or the w-/h- class, stroke 2.
export const ArchiveRestore = wrapLucideIcon(ArchiveRestoreGlyph);
export const ArrowDownAZ = wrapLucideIcon(ArrowDownAZGlyph);
export const ArrowDownWideNarrow = wrapLucideIcon(ArrowDownWideNarrowGlyph);
export const Braces = wrapLucideIcon(BracesGlyph);
export const Circle = wrapLucideIcon(CircleGlyph);
export const CircleSlash = wrapLucideIcon(CircleSlashGlyph);
export const Columns3 = wrapLucideIcon(Columns3Glyph);
export const FileBox = wrapLucideIcon(FileBoxGlyph);
export const FolderInput = wrapLucideIcon(FolderInputGlyph);
export const Heading3 = wrapLucideIcon(Heading3Glyph);
export const Loader2 = wrapLucideIcon(Loader2Glyph);
export const Maximize2 = wrapLucideIcon(Maximize2Glyph);
export const Minimize2 = wrapLucideIcon(Minimize2Glyph);
export const OctagonX = wrapLucideIcon(OctagonXGlyph);
export const PowerOff = wrapLucideIcon(PowerOffGlyph);
export const Rows3 = wrapLucideIcon(Rows3Glyph);
export const Smile = wrapLucideIcon(SmileGlyph);
export const Split = wrapLucideIcon(SplitGlyph);
export const Square = wrapLucideIcon(SquareGlyph);
export const Variable = wrapLucideIcon(VariableGlyph);
export const ZapOff = wrapLucideIcon(ZapOffGlyph);
export const CaseSensitive = wrapLucideIcon(CaseSensitiveGlyph);
export const ChevronsDownUp = wrapLucideIcon(ChevronsDownUpGlyph);
export const Columns2 = wrapLucideIcon(Columns2Glyph);
export const Crosshair = wrapLucideIcon(CrosshairGlyph);
export const FolderUp = wrapLucideIcon(FolderUpGlyph);
export const GripHorizontal = wrapLucideIcon(GripHorizontalGlyph);
export const Link2 = wrapLucideIcon(Link2Glyph);
export const PlayCircle = wrapLucideIcon(PlayCircleGlyph);
export const Rows2 = wrapLucideIcon(Rows2Glyph);
export const BrainCircuit = wrapLucideIcon(BrainCircuitGlyph);
export const ServerOff = wrapLucideIcon(ServerOffGlyph);
export const Dna = wrapLucideIcon(DnaGlyph);
export const PanelRight = wrapLucideIcon(PanelRightGlyph);
export const ALargeSmall = wrapLucideIcon(ALargeSmallGlyph);
export const Binary = wrapLucideIcon(BinaryGlyph);
export const Edit2 = wrapLucideIcon(Edit2Glyph);
export const MessageCircleWarning = wrapLucideIcon(MessageCircleWarningGlyph);
