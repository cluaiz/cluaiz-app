import React, { useEffect, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { artifactsOffered, useArtifactItems } from '../../../store/library/useArtifactItems';
import { openWorkRoute, type WorkRoute } from '../../notebook/workNavigation';
import type { ArtifactHome } from '../homeArtifacts';
import { ArtifactsOpening } from './ArtifactsFrame';
import { ArtifactsView } from './ArtifactsView';
import { ItemOpening } from './ContentSkeleton';

/** Everything the AI made. `openId`: the item that is open over the list. `home`: only what belongs to it, with a way back to it. */
export const ArtifactsPage: React.FC<{ openId?: string; onOpen: (id: string | null) => void; home?: ArtifactHome; onBack?: () => void }> = ({ openId, onOpen, home, onBack }) => {
    const offered = useArtifactItems(state => state.offered), epoch = useArtifactItems(state => state.epoch);
    const [asked, setAsked] = useState(-1);
    useEffect(() => { void artifactsOffered().then(() => setAsked(epoch)); }, [epoch]);
    if (offered) return <ArtifactsView openId={openId} onOpen={onOpen} home={home} onBack={onBack} />;
    return offered === false || asked === epoch
        ? <EmptyState className="h-full" title="Artifacts are not available" description="The connected Engine does not keep them, or it did not answer."
            action={onBack && <Button type="button" size="sm" variant="secondary" onClick={onBack}>Back to {home?.name}</Button>} />
        : openId ? <ItemOpening onBack={() => onOpen(null)} /> : <ArtifactsOpening place={home?.name} onBack={onBack} />;
};

/** The Artifacts of one project or of Personal, inside it: the address names the home and the item that is open */
export function HomeArtifacts({ name, route, onBack }: { name: string; route: WorkRoute; onBack: () => void }) {
    const { viewId, projectId, trail } = route;
    return <section aria-label={`${name} artifacts`} className="flex min-h-0 flex-1 flex-col overflow-clip">
        <ArtifactsPage home={{ projectId, name }} openId={trail[0]} onBack={onBack}
            onOpen={id => openWorkRoute({ viewId, projectId, area: 'artifacts', trail: id ? [id] : [] })} />
    </section>;
}
