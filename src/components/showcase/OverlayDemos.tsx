import { Smile } from '../../../packages/sdk/src/icons/animated/named';
import { Button } from '@cluaiz/ui/button';
import { Dialog } from '@cluaiz/ui/overlay';
import { PortConfirmModal } from '../ui/modal/PortConfirmModal';

import { LabelModal } from '../ui/LabelModal';
import { EmojiPicker } from '../../../packages/sdk/src/ui/pickers/EmojiPicker';
import { toast } from '@cluaiz/ui/feedback';
import type { ShowcaseDemoState } from './state';
export function OverlayDemos(state: ShowcaseDemoState){
const {selectedId, isConfirmOpen, setIsConfirmOpen, isPortModalOpen, setIsPortModalOpen, isLabelModalOpen, setIsLabelModalOpen, isEmojiPickerOpen, setIsEmojiPickerOpen, selectedEmoji, setSelectedEmoji, emojiTriggerRef}=state;
return <>
{selectedId === 'emojipicker' && (
                        <div className="p-xl rounded-[var(--radius-lg)] bg-[var(--bg-secondary)]/50 border border-[var(--border-color)] space-y-lg max-w-sm">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h4 className="text-sm font-bold text-[var(--text-primary)]">EmojiPicker</h4>
                                    <p className="text-xs text-[var(--text-muted)]">Selected: <span className="text-xl">{selectedEmoji}</span></p>
                                </div>
                                <div className="relative">
                                    <Button
                                        ref={emojiTriggerRef}
                                        variant="cyber"
                                        size="sm"
                                        onClick={() => setIsEmojiPickerOpen(!isEmojiPickerOpen)}
                                    >
                                        <Smile className="w-3.5 h-3.5 mr-1.5" />
                                        Open Reaction Picker
                                    </Button>
                                    {isEmojiPickerOpen && (
                                        <div className="absolute bottom-full mb-sm right-0 z-dropdown">
                                            <EmojiPicker
                                                onSelect={(e) => {
                                                    setSelectedEmoji(e);
                                                    setIsEmojiPickerOpen(false);
                                                }}
                                                onClose={() => setIsEmojiPickerOpen(false)}
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
{selectedId === 'dialog' && (
                        <div className="p-xl rounded-[var(--radius-lg)] bg-[var(--bg-secondary)]/50 border border-[var(--border-color)] space-y-lg max-w-md">
                            <div>
                                <h4 className="text-sm font-bold text-[var(--text-primary)]">Dialog (tone danger)</h4>
                                <p className="text-xs text-[var(--text-muted)]">A destructive confirm: the one Dialog with tone="danger".</p>
                            </div>
                            <Button variant="destructive" size="sm" onClick={() => setIsConfirmOpen(true)}>
                                Trigger Confirmation Dialog
                            </Button>
                            <Dialog open={isConfirmOpen} size="sm" tone="danger"
                                title="Purge Active Inference Context?"
                                description="This will reset the current KV cache in VRAM. All unsaved tokens will be discarded."
                                onClose={() => setIsConfirmOpen(false)}
                                actions={[
                                    { label: 'Cancel', onClick: () => setIsConfirmOpen(false) },
                                    { label: 'Purge VRAM', danger: true, onClick: () => {
                                    setIsConfirmOpen(false);
                                    toast.success('Action successfully confirmed.');
                                } },
                                ]} />
                        </div>
                    )}
{selectedId === 'portmodal' && (
                        <div className="p-xl rounded-[var(--radius-lg)] bg-[var(--bg-secondary)]/50 border border-[var(--border-color)] space-y-lg max-w-md">
                            <div>
                                <h4 className="text-sm font-bold text-[var(--text-primary)]">PortConfirmModal</h4>
                                <p className="text-xs text-[var(--text-muted)]">Server daemon port reconfiguration restart warning.</p>
                            </div>
                            <Button variant="outline" size="sm" onClick={() => setIsPortModalOpen(true)}>
                                Open Port Modal
                            </Button>
                            <PortConfirmModal
                                open={isPortModalOpen}
                                pendingPort={8088}
                                currentPort="8080"
                                isUpdating={false}
                                onConfirm={() => setIsPortModalOpen(false)}
                                onCancel={() => setIsPortModalOpen(false)}
                            />
                        </div>
                    )}
{selectedId === 'labelmodal' && (
                        <div className="p-xl rounded-[var(--radius-lg)] bg-[var(--bg-secondary)]/50 border border-[var(--border-color)] space-y-lg max-w-md">
                            <div>
                                <h4 className="text-sm font-bold text-[var(--text-primary)]">LabelModal</h4>
                                <p className="text-xs text-[var(--text-muted)]">Interactive tag ribbons pool manager.</p>
                            </div>
                            <Button variant="secondary" size="sm" onClick={() => setIsLabelModalOpen(true)}>
                                Open Ribbon Manager
                            </Button>
                            <LabelModal
                                isOpen={isLabelModalOpen}
                                onClose={() => setIsLabelModalOpen(false)}
                                onApply={(n) => {
                                    setIsLabelModalOpen(false);
                                    toast.success(`Applied tag: ${n}`);
                                }}
                                onCreate={(n) => {
                                    setIsLabelModalOpen(false);
                                    toast.success(`Created tag: ${n}`);
                                }}
                                existingTags={['urgent:urgent', 'core-engine:info', 'memory-leak:warning']}
                            />
                        </div>
                    )}
</>;
}
