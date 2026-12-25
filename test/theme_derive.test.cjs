const {test}=require('node:test');
const assert=require('node:assert/strict');
const {load}=require('./cepHarness.cjs');

const {THEMES,THEME_CHOICES,THEME_VARIANTS,LIGHT_THEMES,RENAMED_THEMES,themePalette}=load('packages/ui/src/theme/themes.ts',{});
// The derivation rules are checked on a fixed theme (the Dark Modern values of 2026-11), so a change of the
// Settings palettes does not change what these tests pin.
const DARK_MODERN={name:'Dark Modern',class:'theme-dark',properties:{
    '--bg-primary':'#09090b','--bg-secondary':'#121214','--bg-tertiary':'#18181b','--border-color':'#27272a',
    '--accent-color':'#4f46e5','--accent-glow':'rgba(79, 70, 229, 0.25)','--text-primary':'#f4f4f5',
    '--text-secondary':'#d4d4d8','--text-muted':'#9ca3af','--radius-base':'8px',
    '--font-family':'system-ui, -apple-system, sans-serif','--border-style':'solid','--glow-effect':'0 0 10px rgba(79, 70, 229, 0.15)'}};
const shadows=load('packages/ui/src/theme/shadows.ts',{});
const {deriveThemeVars,deriveRadii}=load('packages/ui/src/theme/deriveThemeVars.ts',{'./shadows':shadows});
const SYSTEM_STACK='system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
// The App defaults (src/store/ui/useThemeStore.ts): accent #4f46e5, glow 15, border 50, text 14px, system font.
const DEFAULTS={dark:true,accent:'#4f46e5',bgGlowOpacity:15,borderStrength:50,fontSize:14,textScale:1,fontFamily:SYSTEM_STACK,compactMode:false};

test('dark theme with default knobs gives the values ThemeProvider set before the move',()=>{
    const {vars,rootFontSize}=deriveThemeVars(DARK_MODERN,DEFAULTS);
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
        // The foundation shadows for a dark theme (FOUNDATION.md section 7), without extra surface tinting.
        '--shadow-sm':'0 1px 3px rgb(0 0 0 / 0.6), 0 1px 2px rgb(0 0 0 / 0.4)',
        '--shadow-md':'0 4px 12px rgb(0 0 0 / 0.6), 0 1px 3px rgb(0 0 0 / 0.4)',
        '--shadow-lg':'0 12px 32px rgb(0 0 0 / 0.7), 0 2px 6px rgb(0 0 0 / 0.4)',
        '--shadow-overlay':'0 16px 48px rgb(0 0 0 / 0.75), 0 2px 8px rgb(0 0 0 / 0.4)',
        '--scrollbar-bg':'#121214',
        '--scrollbar-thumb':'#27272a',
        '--radius-none':'0px','--radius-sm':'4px','--radius-md':'8px','--radius-lg':'8px','--radius-xl':'16px','--radius-full':'9999px',
    });
});

test('border strength, compact mode and a sharp theme follow the ThemeProvider rules',()=>{
    const low=deriveThemeVars(DARK_MODERN,{...DEFAULTS,borderStrength:20}).vars;
    assert.equal(low['--border-color'],'color-mix(in srgb, color-mix(in srgb, #4f46e5 calc(var(--bg-glow-opacity) * 15%), #27272a) 40%, transparent)');
    const high=deriveThemeVars(DARK_MODERN,{...DEFAULTS,borderStrength:100,compactMode:true});
    assert.equal(high.vars['--text-secondary'],'color-mix(in srgb, #f4f4f5 100%, #d4d4d8)');
    assert.equal(high.rootFontSize,'93.75%');
    assert.deepEqual({...deriveRadii('0px')},{'--radius-none':'0px','--radius-md':'0px','--radius-sm':'0px','--radius-lg':'0px','--radius-xl':'0px','--radius-full':'0px'});
});

test('radius scale follows the theme radius base',()=>{
    assert.deepEqual({...deriveRadii('4px')},{'--radius-none':'0px','--radius-sm':'2px','--radius-md':'4px','--radius-lg':'4px','--radius-xl':'8px','--radius-full':'9999px'});
    assert.deepEqual({...deriveRadii('12px')},{'--radius-none':'0px','--radius-sm':'6px','--radius-md':'12px','--radius-lg':'12px','--radius-xl':'24px','--radius-full':'9999px'});
});

test('each Settings theme is a family of six variants; a dot sets background and accent together',()=>{
    assert.equal(THEME_CHOICES.length,8);
    assert.equal(THEME_CHOICES.filter(id=>LIGHT_THEMES.includes(id)).length,4);
    for(const id of THEME_CHOICES){
        const variants=THEME_VARIANTS[id];
        assert.equal(variants.length,6,id);
        assert.equal(new Set(variants.map(v=>v.accent)).size,6,`${id} accents are unique`);
        for(const {bg,accent} of variants){
            const p=themePalette(id,accent).properties;
            assert.equal(p['--bg-primary'],bg);
            assert.equal(p['--accent-color'],accent);
        }
        assert.equal(THEMES[id].properties['--bg-primary'],variants[0].bg,`${id} default is its first dot`);
    }
    assert.equal(THEMES.dark.properties['--bg-primary'],'#000000');
});

test('a colour from the picker tints the background too, and old theme names move to a family',()=>{
    const dark=themePalette('dark','#ff0000').properties;
    assert.notEqual(dark['--bg-primary'],'#000000');
    assert.equal(dark['--accent-color'],'#ff0000');
    const light=themePalette('light','#0000ff').properties;
    assert.notEqual(light['--bg-primary'],'#ffffff');
    for(const target of Object.values(RENAMED_THEMES)) assert.ok(THEME_CHOICES.includes(target),target);
});

test('muted text can be read on every surface of every variant: 4.5:1',()=>{
    const light=hex=>[0.2126,0.7152,0.0722].reduce((sum,share,at)=>{const part=parseInt(hex.slice(1+at*2,3+at*2),16)/255;return sum+share*(part<=0.04045?part/12.92:((part+0.055)/1.055)**2.4);},0);
    for(const [id,variants] of Object.entries(THEME_VARIANTS))for(const {accent} of variants){
        const colours=themePalette(id,accent).properties;
        for(const surface of ['--bg-primary','--bg-secondary','--bg-tertiary']){
            const [low,high]=[light(colours['--text-muted']),light(colours[surface])].sort((a,b)=>a-b),found=(high+0.05)/(low+0.05);
            assert.ok(found>=4.5,`${id} ${accent} ${surface}: ${found.toFixed(2)}`);
        }
    }
});
