import React from 'react';
import { VoicePill, type VoicePillStopReason } from './VoicePill';

export interface ChatVoiceButtonProps {
    /** The microphone is recording (drives the open pill with waveform and time). */
    active?: boolean;
    /** Live voice level 0..1; the waveform and the glow follow it. */
    audioLevel?: number;
    disabled?: boolean;
    className?: string;
    /** The user pressed the pill: start recording. */
    onStart?(): void;
    /** The user stopped: 'cancel' after a slide to cancel, any other reason means stop and keep the words. */
    onStop?(reason: VoicePillStopReason): void;
}

/**
 * The chat composer's voice control as the App draws it: a VoicePill that opens into a waveform with the recording
 * time and slide to cancel. It holds no microphone logic; the owner starts and stops recording (the App's
 * VoiceInputControl runs dictation and passes `active` and `audioLevel`).
 */
export const ChatVoiceButton = React.forwardRef<HTMLDivElement, ChatVoiceButtonProps>(function ChatVoiceButton(
    { active = false, audioLevel = 0, disabled = false, className = '', onStart, onStop }, ref) {
    return <div ref={ref} className={`relative flex items-center ${className}`}>
        <VoicePill
            size={32}
            accentColor="var(--accent-color)"
            iconColor="var(--text-muted)"
            background="var(--bg-tertiary)"
            shape="pill"
            mode="auto"
            waveform
            showTime
            slideToCancel
            active={active}
            audioLevel={audioLevel}
            reactive="simulated"
            disabled={disabled}
            onStart={() => onStart?.()}
            onStop={({ reason }) => onStop?.(reason)}
            className="transition-all"
        />
    </div>;
});
