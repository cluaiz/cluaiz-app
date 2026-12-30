import React from 'react';

/** Keep the extension visible when a narrow tab or attachment truncates the name. */
export function FileLabel({ name }: { name: string }) {
    const dot = name.lastIndexOf('.');
    const suffix = dot > 0 && name.length - dot <= 11 ? name.slice(dot) : '';
    return <span className="flex min-w-0">
        <span className="truncate">{name.slice(0, name.length - suffix.length)}</span>
        {suffix && <span className="shrink-0">{suffix}</span>}
    </span>;
}
