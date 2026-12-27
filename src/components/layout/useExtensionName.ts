import { useEffect, useState } from 'react';
import { workspaceExtensions } from '../../extensions/bundled';
import { installedExtensions } from '../../extensions/packages/store';

/** What the open extension is called; one that was installed is looked up in the list of installed apps. */
export function useExtensionName(id?: string): string | undefined {
    const own = id ? workspaceExtensions.get(id)?.manifest.name : undefined, [found, setFound] = useState<{ id: string; name: string }>();
    useEffect(() => {
        if (!id || own) return;
        let active = true;
        installedExtensions.list().then(records => { const name = records.find(record => record.id === id)?.name; if (active && name) setFound({ id, name }); }, () => undefined);
        return () => { active = false; };
    }, [id, own]);
    return own ?? (found?.id === id ? found?.name : undefined);
}
