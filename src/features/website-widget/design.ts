export interface WidgetConfig {
    theme: {
        primaryColor: string;
        secondaryColor: string;
        useGradient: boolean;
        iconColor: string;
        iconStyle: 'solid' | 'outline';
        showBox: boolean;
        boxRadius: number;
        iconScale: number;
        boxAnimation: 'none' | 'pulse' | 'ripple' | 'morph' | 'orbit' | 'shake' | 'bounce' | 'swing' | 'beat' | 'glow' | 'tilt';
    };
    icon: {
        type: 'chat' | 'message' | 'robot' | 'sparkles' | 'comment' | 'icon6' | 'icon7' | 'icon8' | 'cluaiz3bairobot';
        size: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
    };
    animation: {
        robot: 'none' | 'float' | 'wave' | 'bounce' | 'peep' | 'glitch' | 'spin';
        simple: 'ripple' | 'pulse' | 'morph' | 'shake' | 'glow' | 'bounce' | 'swing' | 'beat' | 'tilt';
        entrance: 'popup' | 'slide' | 'fade' | 'zoom' | 'elastic' | 'rotate';
        speed: number;
        intensity: number;
    };
    position: {
        horizontal: 'left' | 'right';
        vertical: 'bottom' | 'top';
        offsetX: number;
        offsetY: number;
    };
    behavior: {
        robot: {
            hover: 'none' | 'giggle' | 'wave' | 'surprise';
            click: 'none' | 'nod' | 'jump' | 'wink' | 'close-eyes';
        };
        icon: {
            hover: 'none' | 'scale' | 'spin' | 'glow-boost' | 'magnetic';
            click: 'pop' | 'ripple-burst';
        };
    };
    robot: {
        eyeColor: string;
        cheekColor: string;
        lipColor: string;
        earColor: string;
        eyebrowColor: string;
        bodyColor: string;
        // Gradient system
        useGradient: boolean;
        gradientType: 'linear' | 'radial' | 'conic';
        gradientColor1: string;
        gradientColor2: string;
        gradientAngle: number;
        animateGradient: boolean;
    };
    window: {
        theme: 'auto' | 'light' | 'dark';
        colorMode: 'auto' | 'custom';
        customColor?: string;
    };
}

export const defaultConfig: WidgetConfig = {
    theme: {
        primaryColor: '#3B82F6',

        secondaryColor: '#8B5CF6',
        useGradient: true,
        iconColor: '#FFFFFF',
        iconStyle: 'solid',
        showBox: true,
        boxRadius: 50,
        iconScale: 1.0,
        boxAnimation: 'none',
    },
    icon: {
        type: 'robot',
        size: 'md',
    },
    animation: {
        robot: 'float',
        simple: 'ripple',
        entrance: 'popup',
        speed: 1.0, // Normal speed
        intensity: 1.0 // Normal intensity
    },
    position: {
        horizontal: 'right',
        vertical: 'bottom',
        offsetX: 20,
        offsetY: 20
    },
    behavior: {
        robot: { hover: 'giggle', click: 'nod' },
        icon: { hover: 'magnetic', click: 'ripple-burst' }
    },
    robot: {
        eyeColor: '#3B82F6',
        cheekColor: '#F472B6',
        lipColor: '#F472B6',
        earColor: '#0F172A',
        eyebrowColor: '#F59E0B',
        bodyColor: '#FFFFFF',
        useGradient: false,
        gradientType: 'linear',
        gradientColor1: '#3B82F6',
        gradientColor2: '#8B5CF6',
        gradientAngle: 45,
        animateGradient: false
    },
    window: {
        theme: 'auto',
        colorMode: 'auto',
        customColor: '#3B82F6'
    }
};

// Behavior Options
export const ROBOT_HOVER_BEHAVIORS = [
    { id: 'giggle', name: 'Happy Shake', desc: 'Cute wiggle', emoji: '🎵' },
    { id: 'wave', name: 'Wave Hello', desc: 'Friendly greeting', emoji: '👋' },
    { id: 'surprise', name: 'Surprise', desc: 'Reacts to mouse', emoji: '😲' },
    { id: 'none', name: 'Ignore', desc: 'No reaction', emoji: '😐' },
] as const;

export const ROBOT_CLICK_BEHAVIORS = [
    { id: 'none', name: 'None', desc: 'No reaction', emoji: '🚫' },
    { id: 'nod', name: 'Nod', desc: 'Acknowledges click', emoji: '👍' },
    { id: 'jump', name: 'Jump', desc: 'Excited hop', emoji: '☝️' },
    { id: 'wink', name: 'Wink', desc: 'Playful wink', emoji: '😉' },
    { id: 'close-eyes', name: 'Close Eyes', desc: 'Sleepy blink', emoji: '😴' },
] as const;

export const ICON_HOVER_BEHAVIORS = [
    { id: 'none', name: 'None', desc: 'No hover effect', emoji: '🚫' },
    { id: 'bounce', name: 'Bounce', desc: 'Gentle bounce', emoji: '⬆️' },
    { id: 'tilt', name: 'Tilt', desc: 'Playful lean', emoji: '📐' },
    { id: 'pulse', name: 'Pulse', desc: 'Gentle heartbeat', emoji: '💓' },
    { id: 'scale', name: 'Scale Up', desc: 'Simple zoom', emoji: '🔍' },
] as const;

export const ICON_CLICK_BEHAVIORS = [
    { id: 'none', name: 'None', desc: 'No click effect', emoji: '🚫' },
    { id: 'ripple-burst', name: 'Ripple', desc: 'Energy shockwave', emoji: '🌊' },
    { id: 'pop', name: 'Pop', desc: 'Tactile press', emoji: '🍩' },
    { id: 'shake', name: 'Shake', desc: 'Vibrate alert', emoji: '📳' },
    { id: 'flip', name: 'Flip', desc: '3D Rotation', emoji: '🔄' },
] as const;

// Robot Animations (Character Personality)
export const ROBOT_ANIMATIONS = [
    {
        id: 'none',
        name: 'None',
        desc: 'No animation',
        emoji: '🚫'
    },
    {
        id: 'float',
        name: 'Zero-G Float',
        desc: 'Calm floating in space',
        emoji: '🌊'
    },
    {
        id: 'wave',
        name: 'The Wave',
        desc: 'Friendly hello gesture',
        emoji: '👋'
    },
    {
        id: 'bounce',
        name: 'Hyper Bounce',
        desc: 'Excited energy burst',
        emoji: '⚡'
    },
    {
        id: 'peep',
        name: 'Curious Peep',
        desc: 'Playful head tilt',
        emoji: '👀'
    },
    {
        id: 'glitch',
        name: 'Glitch Mode',
        desc: 'Cyberpunk hologram',
        emoji: '✨'
    },
    {
        id: 'spin',
        name: 'Happy Wiggle',
        desc: 'Cute energetic sway',
        emoji: '🎵'
    },
] as const;

// Simple Icon Animations (Abstract Energy)
export const SIMPLE_ANIMATIONS = [
    {
        id: 'none',
        name: 'None',
        desc: 'No animation',
        emoji: '🚫'
    },
    {
        id: 'ripple',
        name: 'Sonar Ripple',
        desc: 'Expanding wave rings',
        emoji: '〰️'
    },
    {
        id: 'pulse',
        name: 'Soft Pulse',
        desc: 'Breathing effect',
        emoji: '💓'
    },
    {
        id: 'glow',
        name: 'Neon Glow',
        desc: 'Radiant aura',
        emoji: '✨'
    },
    {
        id: 'morph',
        name: 'Liquid Morph',
        desc: 'Organic shape shift',
        emoji: '💧'
    },

    {
        id: 'shake',
        name: 'Shake Alert',
        desc: 'Attention grabber',
        emoji: '🔔'
    },
    {
        id: 'bounce',
        name: 'Bounce',
        desc: 'Playful jump',
        emoji: '🏀'
    },
    {
        id: 'swing',
        name: 'Swing',
        desc: 'Pendulum sway',
        emoji: '⏰'
    },
    {
        id: 'beat',
        name: 'Heartbeat',
        desc: 'Rhythmic throb',
        emoji: '❤️'
    },
    {
        id: 'tilt',
        name: '3D Tilt',
        desc: 'Perspective shift',
        emoji: '📐'
    },
] as const;

// Entrance Animations
export const ENTRANCE_ANIMATIONS = [
    { id: 'popup', name: 'Pop Up', desc: 'Bounce from bottom', emoji: '⬆️' },
    { id: 'slide', name: 'Slide In', desc: 'Smooth slide', emoji: '➡️' },
    { id: 'fade', name: 'Fade In', desc: 'Ghost appearance', emoji: '👻' },
    { id: 'zoom', name: 'Zoom In', desc: 'Scale up from zero', emoji: '🔍' },
    { id: 'elastic', name: 'Elastic', desc: 'Bouncy arrival', emoji: '🏀' },
    { id: 'rotate', name: 'Twist In', desc: 'Spin entry', emoji: '🔄' },
] as const;
