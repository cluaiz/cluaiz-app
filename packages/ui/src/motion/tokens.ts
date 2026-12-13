/**
 * Motion tokens for framer-motion, which needs numbers in seconds, not CSS variables. The values match
 * --motion-fast, --motion-normal, --motion-slow and --ease-standard in ../theme/tokens.css; change both
 * together (packages/ui/FOUNDATION.md).
 */
export const motionDuration = {
    fast: 0.15,
    normal: 0.2,
    slow: 0.3,
} as const;

export const motionEase = {
    standard: [0, 0, 0.2, 1],
} as const;

/** Springs. reveal is the scroll reveal used by the chat list and chat messages (useScrollReveal). */
export const motionSpring = {
    reveal: { type: 'spring', stiffness: 320, damping: 24 },
} as const;
