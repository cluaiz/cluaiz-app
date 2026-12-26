import { useEffect, useRef, useState, type RefObject } from 'react';
import type { ChatWindowComposerHandle } from '@cluaiz/ui/chat';
import { toast } from '@cluaiz/ui/feedback';
import type { ChatRow } from '../../data/chatRecords.ts';
import { useWidgetNavStore } from '../../widgetNavStore';
import { draftGoes, sameText, type DraftPlace } from './aiHelp.ts';
import { draftPlace, type Drafts } from './drafts.ts';
import type { ReplyHelp } from './ReplyBox';

/** The chat with the AI beside the open chat, and where its drafts go. A draft goes into the reply box or waits; nothing here sends. */
export function useAiHelp(row: ChatRow | null, box: RefObject<ChatWindowComposerHandle | null>, drafts: Drafts) {
    const [on, setOn] = useState(false), [talking, setTalking] = useState(false), [calling, setCalling] = useState(false);
    /** By chat: the draft that was put into its box, and one that waits for a yes */
    const [placed, setPlaced] = useState<Record<string, string>>({}), [offers, setOffers] = useState<Record<string, string | undefined>>({});
    /** The chat whose reply box holds the draft that was put into it, unchanged */
    const [holds, setHolds] = useState<string | null>(null), latest = useRef(placed);
    latest.current = placed;
    const id = row?.session_id ?? '', sidebar = useWidgetNavStore(state => state.sidebarMode);
    // The App has one open chat at a time: the one in the sidebar and this one take turns
    useEffect(() => { if (sidebar === 'chat') setOn(false); }, [sidebar]);
    const show = (talk: boolean) => { useWidgetNavStore.getState().setSidebarMode('menu'); setOn(true); setTalking(talk); };
    const close = () => { setOn(false); setTalking(false); };
    const offer = (text?: string) => setOffers(all => ({ ...all, [id]: text }));

    const mark = (text: string) => { setPlaced(all => (latest.current = { ...all, [id]: text })); setHolds(box.current ? id : null); };
    const typed = (text: string) => setHolds(sameText(text, latest.current[id]) ? id : null);
    const put = (text: string) => {
        let there = text;
        if (box.current) { box.current.setText(text); there = box.current.getText(); }
        else {
            drafts.set(draftPlace(id, 'reply'), text);
            toast.info('The draft waits for this chat. Take the chat over to read and send it.');
        }
        mark(there);
        offer();
    };
    const draft = (text: string) => {
        const typed = box.current ? box.current.getText() : drafts.get(draftPlace(id, 'reply')) ?? '';
        if (typed.trim() === text.trim()) return mark(typed);
        if (draftGoes(typed, placed[id]) === 'in') put(text); else offer(text);
    };
    const placeOf = (text: string): DraftPlace | null => {
        if (sameText(text, offers[id])) return 'offered';
        if (!sameText(text, placed[id])) return null;
        return holds === id ? 'box' : !box.current && sameText(drafts.get(draftPlace(id, 'reply')), text) ? 'waits' : null;
    };
    const help: ReplyHelp = { open: on, calling, onAsk: () => show(false), onTalk: () => show(true), draft: placed[id], offer: offers[id], onTakeOffer: () => put(offers[id] ?? ''), onDropOffer: () => offer(), onText: typed };
    /** Deleted chats: a draft that was put in or waits for a yes goes too */
    const forget = (gone: readonly string[]) => {
        const without = <T,>(all: Record<string, T>) => Object.fromEntries(Object.entries(all).filter(([chat]) => !gone.includes(chat)));
        setPlaced(without);
        setOffers(without);
    };
    return { open: on, forget, close, talking, talkStarted: () => setTalking(false), setCalling, draft, placeOf, help };
}
