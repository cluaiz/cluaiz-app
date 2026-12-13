export interface MessageTelemetryProps {
    tps: number | string;
    /** Total time, already formatted as seconds. */
    elapsed: string;
    /** Time to first token, already formatted as seconds. */
    ttft: string;
    tokens: number | string;
}

/** The App chat's speed line under an answer: TPS, time, time to first token and tokens. */
export function MessageTelemetry({ tps, elapsed, ttft, tokens }: MessageTelemetryProps) {
    return (
        <>
            <span><b className="text-[var(--text-primary)] font-semibold">{tps}</b> TPS</span>
            <span>·</span>
            <span><b className="text-[var(--text-primary)] font-semibold">{elapsed}</b>s</span>
            <span>·</span>
            <span><b className="text-[var(--text-primary)] font-semibold">{ttft}</b>s TTFT</span>
            <span>·</span>
            <span><b className="text-[var(--text-primary)] font-semibold">{tokens}</b> Tokens</span>
        </>
    );
}
