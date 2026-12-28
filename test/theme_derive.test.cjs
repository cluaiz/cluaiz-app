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

// -- background and brand colour, each chosen alone

const BACKGROUND=['--bg-primary','--bg-secondary','--bg-tertiary','--border-color','--text-primary','--text-secondary','--text-muted'];
const SURFACES=BACKGROUND.slice(0,3);
const PAINTED=[...SURFACES,'--border-color','--shadow-md','--text-primary','--text-muted'];
const pick=(from,names)=>Object.fromEntries(names.map(name=>[name,from[name]]));
const luminance=hex=>[0.2126,0.7152,0.0722].reduce((sum,share,at)=>{const part=parseInt(hex.slice(1+at*2,3+at*2),16)/255;return sum+share*(part<=0.04045?part/12.92:((part+0.055)/1.055)**2.4);},0);
const contrast=(a,b)=>{const [low,high]=[luminance(a),luminance(b)].sort((x,y)=>x-y);return (high+0.05)/(low+0.05);};
const hex=(...parts)=>`#${parts.map(part=>part.toString(16).padStart(2,'0')).join('')}`;
/** What ThemeProvider sets for a pair of colours. */
const painted=(id,accent,background,glow=15)=>{const palette=themePalette(id,accent,background);return deriveThemeVars(palette,{...DEFAULTS,dark:palette.dark,accent,backgroundTint:palette.tint,bgGlowOpacity:glow}).vars;};

test('every ready dot has the colours it had before the two were chosen apart',()=>{
    const before=require('./fixtures/theme_dots.json');
    for(const id of THEME_CHOICES){
        assert.equal(new Set(THEME_VARIANTS[id].map(dot=>dot.bg)).size,6,`${id} backgrounds are unique`);
        THEME_VARIANTS[id].forEach(({bg,accent},at)=>{
            const p=themePalette(id,accent).properties;
            assert.equal(['--bg-primary','--bg-secondary','--bg-tertiary','--border-color','--accent-color','--accent-glow','--text-primary','--text-secondary','--text-muted'].map(name=>p[name]).join(' | '),before[id][at],`${id} ${accent}`);
            assert.deepEqual({...themePalette(id,accent,bg).properties},{...p});
            const knobs={...DEFAULTS,accent,dark:!LIGHT_THEMES.includes(id)};
            assert.deepEqual({...painted(id,accent,bg)},{...deriveThemeVars(themePalette(id,accent),knobs).vars},'the glow of a ready dot is the same too');
        });
    }
});

test('another brand colour moves nothing but the brand; another background never moves the brand',()=>{
    for(const id of THEME_CHOICES)for(const bg of [...THEME_VARIANTS[id].map(dot=>dot.bg),'#123456','#f4ecd8','#808080']){
        const first=themePalette(id,'#ff0000',bg).properties,second=themePalette(id,'#00c2ff',bg).properties;
        assert.equal(first['--bg-primary'],bg);
        assert.deepEqual(pick(first,BACKGROUND),pick(second,BACKGROUND),`${id} ${bg}`);
        assert.equal(first['--accent-color'],'#ff0000');
        assert.equal(second['--accent-color'],'#00c2ff');
        // With the default glow, on the page
        assert.deepEqual(pick(painted(id,'#ff0000',bg),PAINTED),pick(painted(id,'#00c2ff',bg),PAINTED),`${id} ${bg} as painted`);
    }
    // From a ready dot: a new brand colour keeps exactly what the dot painted
    const [dot]=THEME_VARIANTS.jade,mix=share=>`color-mix(in srgb, ${dot.accent} ${share}, `;
    assert.equal(painted('jade',dot.accent,dot.bg)['--bg-primary'],`${mix('calc(var(--bg-glow-opacity) * 10%)')}${dot.bg})`);
    assert.equal(painted('jade','#ff0000',dot.bg)['--bg-primary'],`${mix('1.5%')}${dot.bg})`,'0.15 * 10% written out');
});

test('a chosen background is painted exactly up to the default glow, and more glow mixes the brand colour in',()=>{
    for(const glow of [0,15])assert.equal(painted('dark','#ff0000','#123456',glow)['--bg-primary'],'#123456');
    assert.equal(painted('dark','#ff0000','#123456',100)['--bg-primary'],'color-mix(in srgb, #ff0000 10%, #123456)');
    assert.equal(painted('dark','#ff0000','#123456',100)['--border-color'].startsWith('color-mix(in srgb, #ff0000 15%, #'),true);
    assert.ok(painted('dark','#ff0000','#000000',100)['--bg-primary'].startsWith('color-mix(in srgb, #ff0000 10%, color-mix('));
});

test('text follows the background: 7:1 and 4.5:1 on all surfaces wherever white or black can reach it',()=>{
    let seen=0,short=0,lowest=21;
    const check=bg=>{
        const {properties:p,dark}=themePalette('dark','#ff0000',bg),ends=[contrast(bg,'#ffffff'),contrast(bg,'#000000')];
        const on=name=>Math.min(...SURFACES.map(surface=>contrast(p[name],p[surface])));
        assert.equal(dark,ends[0]>=ends[1],bg);
        assert.equal(themePalette('light','#ff0000',bg).dark,dark,`${bg}: the family does not decide`);
        for(const name of ['--text-secondary','--text-muted'])assert.ok(on(name)>=4.5,`${bg} ${name}: ${on(name).toFixed(2)}`);
        const primary=on('--text-primary');
        if(Math.max(...ends)>=7)assert.ok(primary>=7,`${bg}: ${primary.toFixed(2)}`);
        else {assert.ok(primary>=Math.max(...ends)-0.001,`${bg}: ${primary.toFixed(2)} is the most there is`);short++;}
        seen++;lowest=Math.min(lowest,primary);
    };
    for(let r=0;r<=255;r+=15)for(let g=0;g<=255;g+=15)for(let b=0;b<=255;b+=15)check(hex(r,g,b));
    const greys=[];
    for(let v=0;v<=255;v++){check(hex(v,v,v));if(Math.max(contrast(hex(v,v,v),'#ffffff'),contrast(hex(v,v,v),'#000000'))<7)greys.push(hex(v,v,v));}
    assert.deepEqual([greys[0],greys.at(-1)],['#5a5a5a','#949494'],'greys where no text reaches 7:1');
    assert.ok(lowest>=4.55,String(lowest));
    console.log(`${seen} backgrounds, ${short} where no colour reaches 7:1, lowest primary text ${lowest.toFixed(2)}`);
});

test('without a saved background: the one of the dot, else the mixed one; a broken value counts as none',()=>{
    for(const {bg,accent} of THEME_VARIANTS.ocean)assert.equal(themePalette('ocean',accent).properties['--bg-primary'],bg);
    assert.equal(themePalette('dark','#ff0000').properties['--bg-primary'],'#120505');
    assert.equal(themePalette('light','#0000ff','blue').properties['--bg-primary'],'#f7f7ff');
});
