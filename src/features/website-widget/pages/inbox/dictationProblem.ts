import { microphoneRefusal } from '../../../chat/utils/callRefusal.ts';

/** Why speaking into the reply box does not work, in plain words. The text in the box is not touched. */
export function dictationProblem(problem: string): string {
    const kept = 'Your text is kept, and you can type.';
    if (problem === 'offline') return `The Engine is offline, so your words cannot be written down. ${kept}`;
    if (problem === 'model') return `No speech-to-text model is chosen. Choose one under Models. ${kept}`;
    if (problem === 'call') return `The call with the AI uses the microphone. End it first. ${kept}`;
    // The browser's own English text is all that is left of the reason here
    const name = /denied|not allowed|permission/i.test(problem) ? 'NotAllowedError' : /device not found|no .*device/i.test(problem) ? 'NotFoundError' : null;
    if (!name) return `${problem.replace(/\.?$/, '.')} ${kept}`;
    const { title, hint } = microphoneRefusal({ name });
    return `${title}. ${hint} ${kept}`;
}
