import React from 'react';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
    className?: string;
}

/** Base animated placeholder block using only Cluaiz theme tokens. */
export const Skeleton: React.FC<SkeletonProps> = ({ className = '', ...props }) => (
    <div
        aria-hidden="true"
        className={`animate-pulse rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] ${className}`}
        {...props}
    />
);

export type PageSkeletonVariant = 'cards' | 'docs' | 'chat' | 'list' | 'workspace' | 'media' | 'document';

export interface PageSkeletonProps {
    /** Visual silhouette matching the target page layout. */
    variant: PageSkeletonVariant;
    /** Accessible status label announced by screen readers (never shown as raw text). */
    label?: string;
    /** Item count for repeating layouts ('cards' and 'list'). */
    count?: number;
    className?: string;
}

/**
 * Dedicated, layout-matched skeleton loaders replacing raw "Opening..." / "Loading..." text.
 */
export const PageSkeleton: React.FC<PageSkeletonProps> = ({
    variant,
    label = 'Loading',
    count,
    className = '',
}) => {
    if (variant === 'cards') {
        const items = Array.from({ length: count ?? 4 });
        return (
            <div
                role="status"
                aria-label={label}
                aria-busy="true"
                className={`grid grid-cols-1 gap-lg sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${className}`}
            >
                {items.map((_, index) => (
                    <div
                        key={index}
                        className="flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]"
                    >
                        <Skeleton className="h-24 w-full rounded-none bg-[var(--bg-tertiary)]" />
                        <div className="space-y-sm p-md">
                            <div className="flex items-center justify-between gap-sm">
                                <Skeleton className="h-6 w-6 rounded-[var(--radius-sm)]" />
                                <Skeleton className="h-4 w-14 rounded-[var(--radius-full)]" />
                            </div>
                            <Skeleton className="h-4 w-2/3" />
                            <Skeleton className="h-3 w-1/2" />
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    if (variant === 'docs') {
        return (
            <div
                role="status"
                aria-label={label}
                aria-busy="true"
                className={`mx-auto flex w-full max-w-6xl flex-col gap-xl p-xl ${className}`}
            >
                <div className="space-y-sm">
                    <Skeleton className="h-8 w-56" />
                    <Skeleton className="h-4 w-3/4 max-w-xl" />
                    <Skeleton className="h-4 w-1/2 max-w-md" />
                </div>
                <div className="flex items-center justify-between gap-md">
                    <Skeleton className="h-9 w-44 rounded-[var(--radius-full)]" />
                    <Skeleton className="h-9 w-36 rounded-[var(--radius-md)]" />
                </div>
                <Skeleton className="h-[340px] w-full rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]" />
                <div className="grid grid-cols-1 gap-sm md:grid-cols-3">
                    {Array.from({ length: 6 }).map((_, index) => (
                        <Skeleton key={index} className="h-10 w-full rounded-[var(--radius-md)] bg-[var(--bg-secondary)]" />
                    ))}
                </div>
            </div>
        );
    }

    if (variant === 'chat') {
        return (
            <div
                role="status"
                aria-label={label}
                aria-busy="true"
                className={`mx-auto flex h-full w-full max-w-4xl flex-col justify-between gap-lg p-lg ${className}`}
            >
                <div className="flex flex-col gap-lg pt-lg">
                    <div className="flex justify-end">
                        <Skeleton className="h-10 w-2/5 rounded-[var(--radius-lg)] bg-[var(--bg-secondary)]" />
                    </div>
                    <div className="space-y-sm">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="h-4 w-1/2" />
                    </div>
                    <div className="flex justify-end">
                        <Skeleton className="h-10 w-1/3 rounded-[var(--radius-lg)] bg-[var(--bg-secondary)]" />
                    </div>
                    <div className="space-y-sm">
                        <Skeleton className="h-4 w-4/5" />
                        <Skeleton className="h-4 w-3/5" />
                    </div>
                </div>
                <Skeleton className="h-24 w-full shrink-0 rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]" />
            </div>
        );
    }

    if (variant === 'list') {
        const items = Array.from({ length: count ?? 8 });
        return (
            <div
                role="status"
                aria-label={label}
                aria-busy="true"
                className={`flex flex-col gap-sm px-lg py-sm ${className}`}
            >
                <Skeleton className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--bg-secondary)]" />
                <div className="flex items-center gap-xs py-xs">
                    <Skeleton className="h-6 w-10 rounded-[var(--radius-full)]" />
                    <Skeleton className="h-6 w-14 rounded-[var(--radius-full)]" />
                    <Skeleton className="h-6 w-12 rounded-[var(--radius-full)]" />
                </div>
                <div className="space-y-xs pt-xs">
                    {items.map((_, index) => (
                        <Skeleton key={index} className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--bg-secondary)]" />
                    ))}
                </div>
            </div>
        );
    }

    if (variant === 'media') {
        return (
            <div
                role="status"
                aria-label={label}
                aria-busy="true"
                className={`flex h-full min-h-[240px] w-full flex-col items-center justify-center p-xl ${className}`}
            >
                <Skeleton className="h-56 w-full max-w-lg rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]" />
            </div>
        );
    }

    if (variant === 'document') {
        return (
            <div
                role="status"
                aria-label={label}
                aria-busy="true"
                className={`mx-auto flex w-full max-w-[900px] flex-col gap-md px-md py-xl ${className}`}
            >
                <Skeleton className="h-8 w-2/5" />
                <div className="space-y-sm pt-sm">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-11/12" />
                    <Skeleton className="h-4 w-4/5" />
                </div>
                <div className="space-y-sm pt-md">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-4 w-2/3" />
                </div>
            </div>
        );
    }

    // 'workspace'
    return (
        <div
            role="status"
            aria-label={label}
            aria-busy="true"
            className={`flex h-full w-full flex-col gap-lg p-xl ${className}`}
        >
            <div className="flex items-center justify-between gap-md">
                <Skeleton className="h-7 w-48" />
                <Skeleton className="h-8 w-28 rounded-[var(--radius-md)]" />
            </div>
            <Skeleton className="min-h-[280px] w-full flex-1 rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]" />
        </div>
    );
};
