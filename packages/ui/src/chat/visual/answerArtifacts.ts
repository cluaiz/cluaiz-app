import { codeBlocks } from '../../markdown/codeBlocks';
import { mayBeArtifact, readArtifact, type ChatArtifact } from './artifact';

export interface AnswerArtifact extends ChatArtifact {
    /** Where its block begins in the answer, counted from 1 */
    line: number;
}

/** The pages, drawings and documents of an answer that has ended. A block without its end counts only when the answer is
 *  `complete`: a model may leave the last fence out, and a stopped answer holds half a page. */
export function answerArtifacts(text: string, complete: boolean): AnswerArtifact[] {
    if (!/`{3}|~{3}/.test(text)) return [];
    return codeBlocks(text).flatMap(({ language, value, line, closed }) => {
        const artifact = mayBeArtifact(language) && (closed || complete) ? readArtifact(language, value) : null;
        return artifact && artifact !== 'unknown' ? [{ ...artifact, line }] : [];
    });
}
