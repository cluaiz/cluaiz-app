declare module 'lottie-react' {
    import React from 'react';

    export interface LottieProps {
        animationData?: any;
        src?: string | object;
        loop?: boolean | number;
        autoplay?: boolean;
        style?: React.CSSProperties;
        className?: string;
        lottieRef?: any;
        onComplete?: (event?: any) => void;
        renderer?: 'svg' | 'canvas' | 'html';
        [key: string]: any;
    }

    export const Lottie: React.FC<LottieProps>;
    export default Lottie;

    export function useLottie(options: any): any;
}

declare module '*.css?inline' {
    const css: string;
    export default css;
}

// Vite `?worker` imports (used for the bundled Monaco workers)
declare module '*?worker' {
    const WorkerConstructor: { new (): Worker };
    export default WorkerConstructor;
}
