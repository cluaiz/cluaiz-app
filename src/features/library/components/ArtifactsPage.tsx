import React, { useEffect, useState } from 'react';
import { EmptyState, PageSkeleton } from '@cluaiz/ui/feedback';
import { artifactsOffered, useArtifactItems } from '../../../store/library/useArtifactItems';
import { LibraryPage } from './LibraryPage';

/** Everything the AI made. `openId`: the item that is open over the list. */
export const ArtifactsPage: React.FC<{ openId?: string; onOpen: (id: string | null) => void }> = ({ openId, onOpen }) => {
    const offered = useArtifactItems(state => state.offered), epoch = useArtifactItems(state => state.epoch);
    const [asked, setAsked] = useState(-1);
    useEffect(() => { void artifactsOffered().then(() => setAsked(epoch)); }, [epoch]);
    if (offered) return <LibraryPage made openId={openId} onOpen={onOpen} />;
    return offered === false || asked === epoch
        ? <EmptyState className="h-full" title="Artifacts are not available" description="The connected Engine does not keep them, or it did not answer." />
        : <PageSkeleton variant="cards" count={8} label="Loading Artifacts" />;
};
