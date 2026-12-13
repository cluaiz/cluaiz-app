import React from 'react';
import { ChevronDown, ChevronUp } from '../../../sdk/src/icons/animated/named';
import { Button } from '../button';

export interface CollapsibleUserMessageProps {
    text: string;
    highlights?: string[];
    renderContent: (text: string, highlights?: string[]) => React.ReactNode;
    onMouseUp?: () => void;
}

/** The App chat's user message text: long messages fold at 170px with a Show more / Show less toggle. */
export const CollapsibleUserMessage: React.FC<CollapsibleUserMessageProps> = ({
    text,
    highlights,
    renderContent,
    onMouseUp,
}) => {
    const [isExpanded, setIsExpanded] = React.useState(false);
    const [isOverflowing, setIsOverflowing] = React.useState(false);
    const contentRef = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => {
        const el = contentRef.current;
        if (!el) return;

        const checkOverflow = () => {
            if (el) {
                // If scrollHeight > 180px, it qualifies as a long message to compress
                setIsOverflowing(el.scrollHeight > 180);
            }
        };

        checkOverflow();
        const ro = new ResizeObserver(checkOverflow);
        ro.observe(el);
        return () => ro.disconnect();
    }, [text]);

    return (
        <div className="relative w-full min-w-0 max-w-full overflow-hidden">
            <div
                ref={contentRef}
                dir="auto"
                className={`font-medium select-text break-words [overflow-wrap:anywhere] leading-relaxed font-[family-name:var(--font-family)] transition-all duration-normal ${isOverflowing && !isExpanded ? 'max-h-[170px] overflow-hidden' : ''
                    }`}
                style={{ fontSize: 'var(--chat-bubble-font-size, 14px)', fontFamily: 'var(--font-family)' }}
                onMouseUp={onMouseUp}
            >
                {renderContent(text, highlights)}
            </div>

            {/* Bottom Gradient Fade when Collapsed */}
            {isOverflowing && !isExpanded && (
                <div
                    className="absolute bottom-0 left-0 right-0 h-16 pointer-events-none"
                    style={{
                        background: 'linear-gradient(to top, var(--accent-color) 0%, transparent 100%)'
                    }}
                />
            )}

            {/* Show more / Show less Toggle Button */}
            {isOverflowing && (
                <Button variant="bare"
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        setIsExpanded(prev => !prev);
                    }}
                    className="relative z-sticky mt-1.5 flex items-center gap-xs text-px-11.5 font-semibold text-[var(--text-primary)] hover:text-[var(--text-primary)] underline underline-offset-2 opacity-90 hover:opacity-100 cursor-pointer select-none transition-opacity"
                >
                    {isExpanded ? (
                        <>
                            <span>Show less</span>
                            <ChevronUp className="w-3.5 h-3.5" />
                        </>
                    ) : (
                        <>
                            <span>Show more</span>
                            <ChevronDown className="w-3.5 h-3.5" />
                        </>
                    )}
                </Button>
            )}
        </div>
    );
};
