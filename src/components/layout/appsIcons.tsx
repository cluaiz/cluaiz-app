import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { LayoutDashboard, Store as StoreIcon, useSectionHover } from '../../../packages/sdk/src/icons/animated/named';

export const APP_DESTINATIONS = [
    { view: 'app-store', label: 'App Store', icon: StoreIcon },
    { view: 'app-studio', label: 'App Studio', icon: LayoutDashboard },
] as const;

const dotCoordinates = [6, 12, 18];

export function AppsGridIcon({ className }: { className?: string }) {
    const anchor = useRef<HTMLSpanElement>(null);
    const [hovered, setHovered] = useState(false);
    useSectionHover(anchor, () => setHovered(true), () => setHovered(false));

    return (
        <span ref={anchor} className="contents">
            <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="currentColor">
                {dotCoordinates.flatMap((y, row) => dotCoordinates.map((x, column) => (
                    <motion.circle key={`${x},${y}`} cx={x} cy={y} r={1.6} initial={false}
                        animate={{ r: hovered ? [1.6, 2.3, 1.6] : 1.6 }}
                        transition={{ duration: hovered ? 0.24 : 0, delay: hovered ? (row + column) * 0.035 : 0 }}
                    />
                )))}
            </svg>
        </span>
    );
}
