import { useEffect, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { listTools } from '../../../api/engine/tools/catalog';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';
import { codeTool, PROJECT_TOOL } from '../../chat/utils/codeRequest';
import { useToolInventory } from '../../extensions/toolPackages';
import { openStore } from '../../store/openStore';

/** Says that the AI can only answer here while no installed tool can change the project, and where to get one */
export function CodeToolHint() {
    const scope = useConnectionStore(state => state.getBaseUrl()), revision = useToolInventory(state => state.revision);
    const [missing, setMissing] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        setMissing(false);
        // An Engine that does not answer says nothing about its tools
        listTools('skill', controller.signal).then(tools => { if (!controller.signal.aborted) setMissing(codeTool(tools) === 'none'); }).catch(() => {});
        return () => controller.abort();
    }, [scope, revision]);
    if (!missing) return null;
    return <div role="status" className="flex items-center gap-sm p-sm text-sm border-b border-[var(--border-color)] text-[var(--text-primary)]">
        <span className="min-w-0 flex-1">The AI can answer here. To change files and run checks it needs the Project Code skill.</span>
        <Button size="sm" onClick={() => openStore({ store: 'Skills', package: PROJECT_TOOL })}>Open in Store</Button>
    </div>;
}
