import React from 'react';
import {
    RichHoverCard as SdkRichHoverCard,
    type RichHoverCardProps,
} from '../../../packages/sdk/src/ui/hover-card/RichHoverCard';
import { useProjectStore } from '../../store/workspace/useProjectStore';

export { stripMarkdown } from '../../../packages/sdk/src/ui/hover-card/RichHoverCard';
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
