import { ProjectIcon } from '../../projects/ProjectIcons';
import { AnimatedEmoji } from '../../../../packages/sdk/src/ui/pickers/AnimatedEmoji';

/**
 * Notebook icons are stored as before: a plain emoji ("📘") or, since the shared picker, an icon name ("Briefcase").
 * The project picker speaks "emoji:📘" for emoji, so these two helpers translate at the picker's edge only.
 */
const isIconName = (icon: string) => /^[A-Z][A-Za-z0-9]*$/.test(icon);

export const toPickerValue = (icon: string) => (isIconName(icon) ? icon : `emoji:${icon}`);
export const fromPickerValue = (value: string) => (value.startsWith('emoji:') ? value.slice(6) : value);

/** Draws a notebook or page icon at the font size of its parent, emoji or SVG icon alike */
export function NotebookIcon({ icon }: { icon: string }) {
    if (!isIconName(icon)) return <AnimatedEmoji emoji={icon} />;
    // An emoji glyph draws about 1.2em tall, so an SVG icon gets the same box and fills it, keeping both one size
    return <span className="inline-flex h-[1.2em] w-[1.2em] items-center justify-center align-middle [&_svg]:!h-full [&_svg]:!w-full [&>span]:!h-full [&>span]:!w-full">
        <ProjectIcon name={icon} className="h-full w-full" />
    </span>;
}
