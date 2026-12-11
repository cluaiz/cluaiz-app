import { ShowcaseSidebar } from './sidebar/ShowcaseSidebar';

/** The design system's directory: search and the component list. */
export function ShowcaseDirectory({ className = '' }: { className?: string }) {
    return <ShowcaseSidebar className={className} />;
}
