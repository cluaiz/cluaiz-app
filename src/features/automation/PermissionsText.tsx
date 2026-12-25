import type { PermissionsAsked } from '../../api/engine/automation';
import { describePermissions, placeLines } from './useFlows';

/** What an automation asks for, and one line for each of its folders that is a link: the yes counts for the place it leads to */
export function PermissionsText({ asked }: { asked: PermissionsAsked }) {
    return <>
        {describePermissions(asked.missing)}
        {placeLines(asked.places).map(line => <span key={line} className="mt-xs block [overflow-wrap:anywhere]">{line}</span>)}
    </>;
}
