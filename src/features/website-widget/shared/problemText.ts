import { NotSupported } from '../data/source.ts';

/** An address or a fetch failure helps nobody who sells: no answer at all (status 0) is said in plain words, and so is a server without the method; what a server answered stays */
export const problemText = (error: unknown): string => {
    if (!error) return '';
    if ((error as { status?: unknown }).status === 0) return 'The connection did not answer. Check that it is running, then try again.';
    if (error instanceof NotSupported) return 'The connected server cannot do this yet.';
    return error instanceof Error ? error.message : String(error);
};
