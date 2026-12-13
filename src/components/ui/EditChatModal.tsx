import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@cluaiz/ui/overlay';
import { Button } from '@cluaiz/ui/button';
import { EmojiPickerButton } from '../../../packages/sdk/src/ui/pickers/PickerButtons';
import { toCssPx } from '@cluaiz/ui/utils';
import { Input } from '@cluaiz/ui/input';

export interface EditChatModalProps {
    isOpen: boolean;
    chatId: string | null;
    initialName: string;
    initialEmoji: string;
    onClose: () => void;
    onSave: (id: string, name: string, emoji: string) => void;
}

export const EditChatModal: React.FC<EditChatModalProps> = ({ isOpen, chatId, initialName, initialEmoji, onClose, onSave }) => {
    const [name, setName] = useState(initialName);
    const [emoji, setEmoji] = useState(initialEmoji);
    
    useEffect(() => {
        if (isOpen) {
            setName(initialName);
            setEmoji(initialEmoji);
        }
    }, [isOpen, initialName, initialEmoji]);

    if (!isOpen || !chatId) return null;

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="p-xl max-w-sm overflow-visible bg-[var(--bg-primary)]">
                <DialogHeader className="mb-xl">
                    <DialogTitle>Edit Chat</DialogTitle>
                </DialogHeader>

                <div className="flex flex-col gap-xl">
                    <div className="flex flex-col gap-sm relative">
                        <label className="text-xs font-black text-[var(--text-muted)] uppercase tracking-wider">Chat Icon</label>
                        <div className="flex items-center gap-lg">
                            {emoji.startsWith('http') || emoji.startsWith('/')
                                ? <img src={emoji} alt="" className="w-12 h-12 shrink-0 object-cover rounded-[var(--radius-full)]" />
                                : null}
                            <EmojiPickerButton value={emoji.startsWith('http') || emoji.startsWith('/') ? undefined : emoji} onChange={setEmoji} toCssPx={toCssPx} />
                            <span className="text-xs font-medium text-[var(--text-muted)]">Click the icon to choose a new emoji</span>
                        </div>
                        
                    </div>
                    
                    <div className="flex flex-col gap-sm">
                        <label className="text-xs font-black text-[var(--text-muted)] uppercase tracking-wider">Chat Name</label>
                        <Input 
                            value={name} 
                            onChange={(e) => setName(e.target.value)} 
                            placeholder="Enter chat name..." 
                        />
                    </div>
                </div>

                <DialogFooter className="mt-2xl">
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button variant="default" onClick={() => { onSave(chatId, name, emoji); onClose(); }}>Save Changes</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
