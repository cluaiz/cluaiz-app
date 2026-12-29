import React, { useEffect, useRef, useState } from 'react';
import { Globe, ShieldAlert } from '../../icon/lucide';
import { Button } from '../../button';
import { FRAME_RIGHTS, framePage, frameDocument, type ChatArtifact } from './artifact';

/** The document of the address is one small file of the App itself and measures for a second at most; longer than this,
 *  something is wrong with it */
const ANSWER_MS = 4000;
/** What is tried for a page, in this order. The address may refuse the hosts or be silent, but the open frame starts only
 *  when the user says so. */
type Try = 'hosts' | 'closed' | 'silent' | 'open';

export interface PageFrameProps {
    artifact: Pick<ChatArtifact, 'kind' | 'text' | 'title'>;
    /** Hosts the page may load files from */
    hosts: string[];
    /** Address of the document that holds the frame of a page and is sent with the header `Connection-Allowlist`.
     *  Null, or no function: there is none, and the frame is made here, which cannot stop every way out. An error,
     *  or no answer, counts as an address that is silent. */
    frameAddress?: () => Promise<string | null>;
    /** Fills the place until the closed frame has the page */
    waiting?: React.ReactNode;
}

const Line: React.FC<{ icon: typeof Globe; children: React.ReactNode }> = ({ icon: Icon, children }) =>
    <div role="note" className="flex shrink-0 items-center gap-sm border-b border-[var(--border-color)] px-md py-xs text-xs text-[var(--text-secondary)]">
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{children}
    </div>;

/** Runs a page or a drawing. Says so above it when the page could send out what is in it. */
export const PageFrame: React.FC<PageFrameProps> = ({ artifact: { kind, text, title }, hosts, frameAddress, waiting }) => {
    const [address, setAddress] = useState<string | null | undefined>(frameAddress ? undefined : null);
    // What the document measured, for the page it measured it with
    const [measured, setMeasured] = useState<{ page: string; closed: boolean } | null>(null);
    const frame = useRef<HTMLIFrameElement>(null), ask = useRef(frameAddress);
    const allowed = hosts.join(), page = `${kind}\n${allowed}\n${text}`;
    const [tried, setTried] = useState<{ page: string; now: Try } | null>(null);
    const [failed, setFailed] = useState(false), [attempt, setAttempt] = useState(0);
    const now: Try = tried?.page === page ? tried.now : failed ? 'silent' : allowed ? 'hosts' : 'closed';
    useEffect(() => {
        let here = true;
        void ask.current?.().then(found => { if (here) setAddress(found); }, () => { if (here) setFailed(true); });
        return () => { here = false; };
    }, [attempt]);
    useEffect(() => {
        if (address === null || now === 'silent' || now === 'open') return;
        const hear = (event: MessageEvent) => {
            if (!address || !frame.current || event.source !== frame.current.contentWindow || event.data?.pageFrame !== 'ready') return;
            stop();
            setMeasured({ page, closed: event.data.closed === true });
            // The frame has no origin that could be named here; it holds nothing but the document of the address
            frame.current.contentWindow!.postMessage({ page: framePage({ kind, text }) }, '*');
        };
        const late = setTimeout(() => { stop(); setTried({ page, now: address && now === 'hosts' ? 'closed' : 'silent' }); }, ANSWER_MS);
        const stop = () => { clearTimeout(late); removeEventListener('message', hear); };
        addEventListener('message', hear);
        return stop;
    }, [address, page, now, kind, text]);
    const own = address === null || now === 'open', measuredThis = measured?.page === page && now !== 'silent';
    const open = own || (measuredThis && !measured.closed);
    // The hosts were allowed, but the address did not serve the page with them
    const dropped = Boolean(address && allowed && now !== 'hosts');
    const shown = { title, sandbox: FRAME_RIGHTS, referrerPolicy: 'no-referrer' as const, className: 'block min-h-0 w-full flex-1 border-0 bg-white',
        // White and light: a page without colours of its own is made for that
        style: { colorScheme: 'light' } };
    return <div className="relative flex h-full flex-col" data-page-frame={open ? 'open' : now === 'silent' ? 'silent' : measuredThis ? 'closed' : 'waiting'}>
        {open && <Line icon={ShieldAlert}><span className="min-w-0 flex-1">This {kind} can send what is in it to other computers. {now === 'open' ? 'It runs without the protection of the App.' : 'The browser here cannot stop that.'}</span></Line>}
        {dropped && <Line icon={Globe}><span className="min-w-0 flex-1 break-words">The files from {hosts.join(', ')} were not loaded.</span></Line>}
        {now === 'silent' && <Line icon={ShieldAlert}>
            <span className="min-w-0 flex-1">This {kind} did not start: the protected frame does not answer. Without it, the {kind} can send what is in it to other computers.</span>
            <Button type="button" variant="secondary" size="sm" onClick={() => { setTried(null); setFailed(false); setAttempt(attempt + 1); }}>Try again</Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => setTried({ page, now: 'open' })}>Open anyway</Button>
        </Line>}
        {waiting && !own && !measuredThis && now !== 'silent' && <div className="absolute inset-0 z-10 flex bg-[var(--bg-primary)]">{waiting}</div>}
        {own ? <iframe {...shown} srcDoc={frameDocument({ kind, text }, dropped ? [] : hosts)} />
            : address && now !== 'silent' && <iframe key={`${now}\n${page}`} ref={frame} {...shown} src={`${address}/${now === 'hosts' ? `?hosts=${allowed}` : ''}`} />}
    </div>;
};
