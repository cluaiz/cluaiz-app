import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './Dialog';
import { Button } from './Button';
import { EmojiPickerButton } from '../../../packages/sdk/src/ui/pickers/PickerButtons';
import { toCssPx } from '../../core/appZoom';
import { Input } from './Input';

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
            <DialogContent className="p-6 max-w-sm overflow-visible bg-[var(--bg-primary)]">
                <DialogHeader className="mb-6">
                    <DialogTitle>Edit Chat</DialogTitle>
                </DialogHeader>

                <div className="flex flex-col gap-6">
                    <div className="flex flex-col gap-2 relative">
                        <label className="text-px-11 font-black text-[var(--text-muted)] uppercase tracking-wider">Chat Icon</label>
                        <div className="flex items-center gap-4">
                            {emoji.startsWith('http') || emoji.startsWith('/')
                                ? <img src={emoji} alt="" className="w-12 h-12 shrink-0 object-cover rounded-[var(--radius-full)]" />
                                : null}
                            <EmojiPickerButton value={emoji.startsWith('http') || emoji.startsWith('/') ? undefined : emoji} onChange={setEmoji} toCssPx={toCssPx} />
                            <span className="text-px-11 font-medium text-[var(--text-muted)]">Click the icon to choose a new emoji</span>
                        </div>
                        
                    </div>
                    
                    <div className="flex flex-col gap-2">
                        <label className="text-px-11 font-black text-[var(--text-muted)] uppercase tracking-wider">Chat Name</label>
                        <Input 
                            value={name} 
                            onChange={(e) => setName(e.target.value)} 
                            placeholder="Enter chat name..." 
                        />
                    </div>
                </div>

                <DialogFooter className="mt-8">
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button variant="default" onClick={() => { onSave(chatId, name, emoji); onClose(); }}>Save Changes</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
