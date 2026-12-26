import { NotSupported } from '../data/source.ts';

export type ServerProblem = 'silent' | 'older' | 'no-right' | 'no-widget' | 'failed';
export interface ProblemWords { title: string; text: string }

const field = (error: unknown, name: string): unknown => (error as Record<string, unknown> | null | undefined)?.[name];

export function problemOf(error: unknown): ServerProblem {
    if (error instanceof NotSupported) return 'older';
    if (field(error, 'code') === -32002 || field(error, 'status') === 401 || field(error, 'status') === 403) return 'no-right';
    return field(error, 'status') === 0 ? 'silent' : 'failed';
}

/** What is wrong and what to do about it. `what` is the page: "Chats", "Leads". */
export function problemWords(problem: ServerProblem, what: string, error?: unknown): ProblemWords {
    switch (problem) {
        case 'silent': return { title: 'Your server does not answer', text: `${what} are kept on your widget server. Start it, or look at its address in the settings of the App, under General, Network & Connection. Then try again.` };
        case 'older': return { title: 'This server is older than the widget', text: `The connected server runs, but it cannot give ${what.toLowerCase()} of a website. Update it, or connect the App to a server that has the website widget.` };
        case 'no-right': return { title: `You may not see ${what.toLowerCase()} here`, text: 'Your account has no right to this on the connected server. Ask an owner or admin of your organization.' };
        case 'no-widget': return { title: 'No widget saved yet', text: `${what} come from your website. First make the widget on your server, then put its code on your website.` };
        case 'failed': return { title: `${what} could not be read`, text: error instanceof Error ? error.message : 'The server gave no reason. Try again.' };
    }
}

const PLACES: ReadonlyArray<[RegExp, string]> = [
    [/\bidentity\.(name|greeting|subtitle|placeholder)\b/g, 'The $1'],
    [/\bproject_id\b/g, 'The project'],
];
const LISTS: ReadonlyArray<[RegExp, string]> = [
    [/\bquick_replies\[(\d+)\]/g, 'Quick reply'], [/\bfaqs\[(\d+)\]\.(?:question|answer|id)/g, 'Common question'],
    [/\ballowed_origins\[(\d+)\]/g, 'Allowed website'], [/\bforms\[(\d+)\]/g, 'Form'],
];

/** Why a save was refused. The rules are the server's; only its names for the fields are put into words. */
export function refusalText(error: unknown): string {
    switch (problemOf(error)) {
        case 'silent': return 'The server does not answer. Your changes are kept on this computer. Try again when it runs.';
        case 'no-right': return field(field(error, 'data'), 'needs') === 'project_owner'
            ? 'Only the owner of the server can make the first widget of this project. Ask them, or choose a project that has a widget already.'
            : 'Only an owner or admin of the organization can save the widget.';
        case 'older': return 'The connected server is older than the widget and cannot save it. Update the server.';
        default: {
            const said = error instanceof Error ? error.message : String(error);
            const listed = LISTS.reduce((text, [name, word]) => text.replace(name, (_all, at: string) => `${word} ${Number(at) + 1}`), said);
            return PLACES.reduce((text, [name, word]) => text.replace(name, word), listed);
        }
    }
}
