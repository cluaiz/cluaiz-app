import { useEffect, useState } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { openUrl } from '@tauri-apps/plugin-opener';
import { Download } from '../../../../packages/sdk/src/icons/animated/named';
import { isTauri } from '../../../api/client/ipc';
import { Dialog } from '@cluaiz/ui/overlay';
import { Tooltip } from '@cluaiz/ui/feedback';
import { checkAppRelease, type AppRelease } from '../appReleases';

export function AppUpdateNotice() {
    const [release, setRelease] = useState<AppRelease>();
    const [open, setOpen] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isTauri()) return;
        const controller = new AbortController();
        void getVersion().then(version => checkAppRelease(version, controller.signal))
            .then(candidate => { if (!controller.signal.aborted) setRelease(candidate); })
            .catch(() => {});
        return () => controller.abort();
    }, []);

    if (!release) return null;
    return <>
        <Tooltip title={`Update available · v${release.version}`} position="right">
            <button type="button" aria-label="View App update" onClick={() => setOpen(true)}
                className="rounded-[var(--radius-md)] p-sm text-[var(--accent-color)] hover:bg-[var(--state-hover)]">
                <Download className="h-5 w-5" />
            </button>
        </Tooltip>
        <Dialog open={open} onOpenChange={setOpen} size="md" title={`Cluaiz App v${release.version}`}
            actions={[
                { label: 'Close', onClick: () => setOpen(false) },
                { label: 'Open GitHub release', onClick: () => {
                    void openUrl(release.url).catch(() => setError('Could not open the GitHub release.'));
                } },
            ]}>
            <div className="whitespace-pre-wrap text-base text-[var(--text-secondary)]">
                {release.notes || 'Release notes are available on GitHub.'}
            </div>
            {error && <p role="alert" className="text-base text-[var(--status-error)]">{error}</p>}
        </Dialog>
    </>;
}
