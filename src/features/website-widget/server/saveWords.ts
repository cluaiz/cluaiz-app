import type { WidgetSaveStatus } from '../studio/widgetRuntimeContext';
import type { ServerState } from './widgetServer.ts';
import { problemOf } from '../shared/serverProblem.ts';

export interface SaveWords { tone: 'neutral' | 'success' | 'warning' | 'danger'; text: string }

/** The one line that says where the settings are. `file` is the draft on this computer, `same` is true when a save would change nothing. */
export function saveWords(file: WidgetSaveStatus, server: ServerState, same: boolean): SaveWords {
    if (file === 'loading' || server.phase === 'checking') return { tone: 'neutral', text: 'Loading…' };
    if (server.saving) return { tone: 'neutral', text: 'Saving…' };
    if (server.newer) return { tone: 'warning', text: 'Changed elsewhere' };
    if (server.saveError) return { tone: 'danger', text: 'Not saved' };
    if (file === 'error' || file === 'load-error') return { tone: 'danger', text: file === 'error' ? 'Draft not kept' : 'Draft not read' };
    if (server.phase === 'problem') return { tone: 'warning', text: { silent: 'No answer', older: 'Server too old', 'no-right': 'No access', 'no-widget': '', failed: 'Server error' }[problemOf(server.error)] };
    if (server.phase === 'empty') return { tone: 'warning', text: 'Not on the server' };
    if (!server.widget) return { tone: 'warning', text: 'Choose a widget' };
    return same ? { tone: 'success', text: 'Saved' } : { tone: 'warning', text: 'Not saved yet' };
}
