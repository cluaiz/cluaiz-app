import React from 'react';
import {
    RichHoverCard as SdkRichHoverCard,
    type RichHoverCardProps,
} from '@cluaiz/ui/overlay';
import { useProjectStore } from '../../store/workspace/useProjectStore';

export { stripMarkdown } from '@cluaiz/ui/overlay';
export type { RichHoverCardProps };

/** Reads a file preview from the active project: exact path first, then a suffix match. */
export function readProjectPreview(filePath: string, displayName: string): string | null {
    const project = useProjectStore.getState().getActiveProject();
    const direct = project?.files?.[filePath]?.content;
    if (direct) return direct;
    const match = Object.entries(project?.files || {}).find(([p]) =>
        p.endsWith(displayName) || filePath.endsWith(p)
    );
    return match?.[1]?.content || null;
}

/** App wrapper: feeds the SDK hover card with previews from the open project. */
export const RichHoverCard: React.FC<RichHoverCardProps> = (props) => (
    <SdkRichHoverCard loadPreview={readProjectPreview} {...props} />
);
