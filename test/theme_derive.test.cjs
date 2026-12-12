const {test}=require('node:test');
const assert=require('node:assert/strict');
const {load}=require('./cepHarness.cjs');

const {THEMES}=load('packages/sdk/src/theme/themes.ts',{});
const {deriveThemeVars,deriveRadii}=load('packages/sdk/src/theme/deriveThemeVars.ts',{});
const SYSTEM_STACK='system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
// The App defaults (src/store/ui/useThemeStore.ts): accent #4f46e5, glow 15, border 50, text 14px, system font.
const DEFAULTS={dark:true,accent:'#4f46e5',bgGlowOpacity:15,borderStrength:50,fontSize:14,textScale:1,fontFamily:SYSTEM_STACK,compactMode:false};

test('dark theme with default knobs gives the values ThemeProvider set before the move',()=>{
    const {vars,rootFontSize}=deriveThemeVars(THEMES.dark,DEFAULTS);
    assert.equal(rootFontSize,'100%');
    assert.deepEqual({...vars},{
        '--accent-color-rgb':'79, 70, 229',
        '--accent-contrast':'#ffffff',
        '--bg-primary':'color-mix(in srgb, #4f46e5 calc(var(--bg-glow-opacity) * 10%), #09090b)',
        '--theme-bg-primary':'var(--bg-primary)',
        '--bg-secondary':'color-mix(in srgb, #4f46e5 calc(var(--bg-glow-opacity) * 10%), #121214)',
        '--theme-bg-secondary':'var(--bg-secondary)',
        '--bg-tertiary':'color-mix(in srgb, #4f46e5 calc(var(--bg-glow-opacity) * 10%), #18181b)',
        '--theme-bg-tertiary':'var(--bg-tertiary)',
        '--border-color':'color-mix(in srgb, #4f46e5 calc(var(--bg-glow-opacity) * 15%), #27272a)',
        '--accent-color':'#4f46e5',
        '--accent-glow':'rgba(79, 70, 229, 0.25)',
        '--text-primary':'#f4f4f5',
        '--text-secondary':'#d4d4d8',
        '--text-muted':'#9ca3af',
        '--radius-base':'8px',
        '--font-family':SYSTEM_STACK,
        '--border-style':'solid',
        '--glow-effect':'0 0 10px rgba(79, 70, 229, 0.15)',
        '--text-scale':'1',
        '--chat-bubble-bg-my':'var(--accent-color)',
        '--chat-bubble-fg-my':'#ffffff',
        '--chat-bubble-font-size':'14.5px',
        '--bg-glow-opacity':'0.15',
        '--popup-shadow':'0 12px 40px rgba(0,0,0,0.5)',
        '--scrollbar-bg':'#121214',
        '--scrollbar-thumb':'#27272a',
        '--radius-none':'0px','--radius-sm':'4px','--radius-md':'8px','--radius-lg':'12px','--radius-xl':'16px','--radius-full':'9999px',
    });
});

test('border strength, compact mode and a sharp theme follow the ThemeProvider rules',()=>{
    const low=deriveThemeVars(THEMES.dark,{...DEFAULTS,borderStrength:20}).vars;
    assert.equal(low['--border-color'],'color-mix(in srgb, color-mix(in srgb, #4f46e5 calc(var(--bg-glow-opacity) * 15%), #27272a) 40%, transparent)');
    const high=deriveThemeVars(THEMES.dark,{...DEFAULTS,borderStrength:100,compactMode:true});
    assert.equal(high.vars['--text-secondary'],'color-mix(in srgb, #f4f4f5 100%, #d4d4d8)');
    assert.equal(high.rootFontSize,'93.75%');
    assert.deepEqual({...deriveRadii('0px')},{'--radius-none':'0px','--radius-md':'0px','--radius-sm':'0px','--radius-lg':'0px','--radius-xl':'0px','--radius-full':'0px'});
});

test('radius scale follows the theme radius base',()=>{
    assert.deepEqual({...deriveRadii('4px')},{'--radius-none':'0px','--radius-sm':'2px','--radius-md':'4px','--radius-lg':'6px','--radius-xl':'8px','--radius-full':'9999px'});
    assert.deepEqual({...deriveRadii('12px')},{'--radius-none':'0px','--radius-sm':'6px','--radius-md':'12px','--radius-lg':'18px','--radius-xl':'24px','--radius-full':'9999px'});
});
