import { useEffect } from 'react';
import { useThemeStore, appPalette, isAppDark, themeColours, type PanelStyle } from '../../../store/ui/useThemeStore';
import { ALargeSmall, AppWindow, Clock, CodeXml, Contrast, FoldVertical, Layers, PanelLeft, PanelRight, Pause, Sparkles, SunDim, SunMoon, Type, ZoomIn } from '@cluaiz/ui/icon';
import { SettingSection } from '../SharedComponents';
import { Dropdown } from '@cluaiz/ui/select';
import { ElasticSlider } from '@cluaiz/ui/choice';
import { ZoomControl } from '../../../components/ui/ZoomControl';
import { DEFAULT_BACKGROUND_GLOW, THEME_CHOICES } from '@cluaiz/ui/theme';
import { codeThemesFor, resolveCodeTheme } from '../../../config/codeThemes';
import { FONTS, loadAllFonts } from '../../../config/fonts';
import { ThemePreviewCard } from '@cluaiz/ui/theme';
import { ThemeRows, ThemeRow, Switch, Segmented, ValueBadge, ResetChip, OptionTile, PanelPreview, CodeSample, CONTROL_FRAME, cn } from './themeControls';
// Row icons. ALargeSmall has no animated version, so the proxy gives the static Lucide icon (same artwork style).

/** Interface fonts in the picker's shape (one list in config/fonts.ts) */
const FONT_CHOICES = FONTS.map(font => ({ value: font.value, label: font.label, fontFamily: font.stack }));

/** Panel styles offered, in this order (the previews are drawn by PanelPreview) */
const PANEL_STYLES: { id: PanelStyle; label: string }[] = [
    { id: 'flat', label: 'Flat' },
    { id: 'floating', label: 'Floating' },
    { id: 'islands', label: 'Islands' },
    { id: 'bordered', label: 'Bordered' },
];

/**
 * Body / Sidebar shade as shown next to its slider: the stored -30..30 shown as 0..100, so there are no minus
 * numbers (owner, 2026-11-29). 50 is the theme's own colour; the colours themselves are unchanged.
 */
const shadeLabel = (value: number) => String(Math.round(((value + 30) / 60) * 100));

/** Name of the Borders and contrast slider position */
const borderLabel = (value: number) => (value === 0 ? 'None' : value < 50 ? 'Soft' : value === 50 ? 'Default' : value < 100 ? 'Strong' : 'High');

/** Text size range in px of normal text; 14 is the default */
const TEXT_SIZE_MIN = 11;
const TEXT_SIZE_MAX = 18;
const TEXT_SIZE_DEFAULT = 14;

/*
 * Settings > Theme. Every section is the same card (SettingSection) and every setting the same row
 * (ThemeRow: icon tile, title, one-line description, control on the right), so the page reads as one design
 * with the theme cards. Choices with a picture (theme, panel style) use tiles shaped like the theme cards;
 * short choices use one segmented control; every on / off setting uses one Switch.
 */
export function ThemeSettings() {
    const state = useThemeStore();
    const {
        theme,
        setTheme,
        fontFamily,
        setFontFamily,
        setThemeColours,
        bgGlowOpacity,
        setBgGlowOpacity,
        nightLight,
        setNightLight,
        nightLightAuto,
        setNightLightAuto,
        followSystem,
        setFollowSystem,
        reduceMotion,
        setReduceMotion,
        borderStrength,
        setBorderStrength,
        compactMode,
        setCompactMode,
        localFontSize,
        setLocalFontSize,
        codeTheme,
        setCodeTheme,
        panelStyle,
        setPanelStyle,
        panelShadow,
        setPanelShadow,
        panelBodyShade,
        setPanelBodyShade,
        panelSidebarShade,
        setPanelSidebarShade
    } = state;

    // The picker draws each font name in its own font, so the fonts are downloaded when this page opens
    useEffect(() => { loadAllFonts(); }, []);

    // Night light and the code sets go by the background on screen, which can be light in a dark family
    const isDark = isAppDark(state);
    /** Not a ready dot: the glow starts to mix the brand colour in only above its default (deriveThemeVars) */
    const ownColours = appPalette(state).tint !== themeColours(state).accent.toLowerCase();
    // A light code set saved on a light background shows as 'Match theme' while a dark one is on
    const { custom: customCode } = resolveCodeTheme(codeTheme, isDark);

    return (
        <div className="space-y-2xl select-none">
            <SettingSection title="Appearance Theme">
                {/* Each card is a small picture of the App drawn in that theme's own colours, so the choice is
                    seen before it is made (the way ChatGPT and Claude show Light / Dark), not only an icon. */}
                <div className="p-5 max-sm:p-md grid grid-cols-2 xl:grid-cols-4 gap-lg max-sm:gap-2.5">
                    {THEME_CHOICES.map(id => (
                        <ThemePreviewCard
                            key={id}
                            id={id}
                            {...themeColours(state, id)}
                            active={theme === id}
                            onClick={() => setTheme(id)}
                            onColours={colours => setThemeColours(id, colours)}
                        />
                    ))}
                </div>
                <div className="border-t border-[var(--border-color)]">
                    <ThemeRow
                        icon={SunMoon}
                        title="Match system theme"
                        description="Follow your computer's light or dark mode. When it changes, the App switches to the light or dark theme you picked last."
                        onClick={() => setFollowSystem(!followSystem)}
                        control={<Switch label="Match system theme" checked={followSystem} onChange={setFollowSystem} />}
                    />
                    <ThemeRow
                        icon={CodeXml}
                        title="Code blocks"
                        description={isDark ? 'Colours of code in chat answers. Dark backgrounds offer dark sets only.' : 'Colours of code in chat answers.'}
                        control={
                            <div className="w-[220px]">
                                <Dropdown
                                    options={codeThemesFor(isDark).map(item => ({ value: item.id, label: item.label }))}
                                    value={customCode ? codeTheme : 'auto'}
                                    onChange={setCodeTheme}
                                    className="w-full" />
                            </div>
                        }
                    >
                        <CodeSample />
                    </ThemeRow>
                    {/* Light and glow belong to the look of the theme, so they sit in this card (owner, 2026-11-29) */}
                    {/* Night light is a warm tint for white backgrounds, so it is offered on light backgrounds only */}
                    {!isDark && (
                        <>
                            <ThemeRow
                                icon={SunDim}
                                title="Night light"
                                description="Warm, yellow tint over a light background so white areas are easier on the eyes."
                                control={<><ValueBadge>{nightLight}%</ValueBadge><ResetChip label="Off" active={nightLight === 0} onClick={() => setNightLight(0)} /></>}
                            >
                                <ElasticSlider min={0} max={100} step={1} value={nightLight} onChange={setNightLight} />
                            </ThemeRow>
                            <ThemeRow
                                icon={Clock}
                                title="Only from 7 PM to 7 AM"
                                description="Night light turns on by itself in these hours, at the strength above."
                                onClick={() => setNightLightAuto(!nightLightAuto)}
                                control={<Switch label="Only from 7 PM to 7 AM" checked={nightLightAuto} onChange={setNightLightAuto} />}
                            />
                        </>
                    )}
                    <ThemeRow
                        icon={Sparkles}
                        title="App background tint"
                        description={`Mixes the brand colour into the backgrounds and borders of the whole App.${ownColours ? ` Your background stays as you chose it up to ${DEFAULT_BACKGROUND_GLOW}%.` : ''}`}
                        control={<><ValueBadge>{bgGlowOpacity}%</ValueBadge><ResetChip label="None" active={bgGlowOpacity === 0} onClick={() => setBgGlowOpacity(0)} /></>}
                    >
                        <ElasticSlider min={0} max={100} step={1} value={bgGlowOpacity} onChange={setBgGlowOpacity} />
                    </ThemeRow>
                </div>
            </SettingSection>

            <SettingSection title="Text">
                <ThemeRows>
                    <ThemeRow
                        icon={Type}
                        title="Font"
                        description="Typeface of the whole interface."
                        control={
                            <div className="w-[220px]">
                                <Dropdown options={FONT_CHOICES} value={fontFamily} onChange={setFontFamily} previewFont className="w-full" />
                            </div>
                        }
                    />
                    {/* Changes every text in the App at once (tokens.css multiplies each size by --text-scale), so
                        this page itself is the preview while the slider moves */}
                    <ThemeRow
                        icon={ALargeSmall}
                        title="Text size"
                        description="Size of all text in the App, chat included. Spacing and icons stay the same."
                        control={<><ValueBadge>{localFontSize}px</ValueBadge><ResetChip label="Default" active={localFontSize === TEXT_SIZE_DEFAULT} onClick={() => setLocalFontSize(TEXT_SIZE_DEFAULT)} /></>}
                    >
                        <div className="flex items-center gap-lg">
                            <span className="shrink-0 font-semibold text-[var(--text-muted)]" style={{ fontSize: TEXT_SIZE_MIN }} aria-hidden>A</span>
                            <ElasticSlider className="flex-1" min={TEXT_SIZE_MIN} max={TEXT_SIZE_MAX} step={1} value={localFontSize} onChange={setLocalFontSize} />
                            <span className="shrink-0 font-semibold text-[var(--text-muted)]" style={{ fontSize: TEXT_SIZE_MAX + 4 }} aria-hidden>A</span>
                        </div>
                    </ThemeRow>
                </ThemeRows>
            </SettingSection>

            <SettingSection title="Layout">
                <ThemeRows>
                    <ThemeRow
                        icon={AppWindow}
                        title="Panel style"
                        description="How the sidebar and the main area sit in the window."
                    >
                        {/* Full row width, like the theme cards above (owner, 2026-11-29: the tiles were too small) */}
                        <div className="grid grid-cols-2 xl:grid-cols-4 gap-lg">
                            {PANEL_STYLES.map(option => (
                                <OptionTile key={option.id} label={option.label} active={panelStyle === option.id} onClick={() => setPanelStyle(option.id)}>
                                    <PanelPreview variant={option.id} />
                                </OptionTile>
                            ))}
                        </div>
                    </ThemeRow>
                    {/* Shadow of the rounded panels; Flat has none and Bordered uses a line instead */}
                    {(panelStyle === 'floating' || panelStyle === 'islands') && (
                        <ThemeRow
                            icon={Layers}
                            title="Panel shadow"
                            description="Outside lifts the panels off the window; Inside presses them into it."
                            control={
                                <Segmented
                                    value={panelShadow}
                                    onChange={setPanelShadow}
                                    options={[{ value: 'none', label: 'None' }, { value: 'outside', label: 'Outside' }, { value: 'inside', label: 'Inside' }]}
                                />
                            }
                        />
                    )}
                    {/* Every panel style keeps the theme's colours; these two make the body or the sidebar lighter or darker */}
                    {(
                        <>
                            <ThemeRow
                                icon={PanelRight}
                                title="Body shade"
                                description="Colour of the main panel: left darker, right lighter. 50 (Default) is the theme's own colour."
                                control={<><ValueBadge>{shadeLabel(panelBodyShade)}</ValueBadge><ResetChip label="Default" active={panelBodyShade === 0} onClick={() => setPanelBodyShade(0)} /></>}
                            >
                                <ElasticSlider min={-30} max={30} step={1} value={panelBodyShade} onChange={setPanelBodyShade} />
                            </ThemeRow>
                            <ThemeRow
                                icon={PanelLeft}
                                title="Sidebar shade"
                                description="Colour of the sidebar, the title bar and the frame: left darker, right lighter. 50 is the theme's own."
                                control={<><ValueBadge>{shadeLabel(panelSidebarShade)}</ValueBadge><ResetChip label="Default" active={panelSidebarShade === 0} onClick={() => setPanelSidebarShade(0)} /></>}
                            >
                                <ElasticSlider min={-30} max={30} step={1} value={panelSidebarShade} onChange={setPanelSidebarShade} />
                            </ThemeRow>
                        </>
                    )}
                    <ThemeRow
                        icon={FoldVertical}
                        title="Density"
                        description="Compact makes spacing and text in the whole App a little smaller."
                        control={
                            <Segmented
                                value={compactMode ? 'compact' : 'comfortable'}
                                onChange={value => setCompactMode(value === 'compact')}
                                options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]}
                            />
                        }
                    />
                    <ThemeRow
                        icon={ZoomIn}
                        title="Zoom"
                        description="Size of the whole App, 50% to 150%. Shortcuts: Ctrl +, Ctrl -, Ctrl 0."
                        control={<ZoomControl className={cn(CONTROL_FRAME, 'px-xs')} />}
                    />
                </ThemeRows>
            </SettingSection>

            <SettingSection title="Accessibility">
                <ThemeRows>
                    <ThemeRow
                        icon={Pause}
                        title="Reduce motion"
                        description="Stops transitions and icon animations."
                        onClick={() => setReduceMotion(!reduceMotion)}
                        control={<Switch label="Reduce motion" checked={reduceMotion} onChange={setReduceMotion} />}
                    />
                    <ThemeRow
                        icon={Contrast}
                        title="Borders and contrast"
                        description="Slide left to hide borders, right for stronger borders and darker text."
                        control={<><ValueBadge>{borderLabel(borderStrength)}</ValueBadge><ResetChip label="Default" active={borderStrength === 50} onClick={() => setBorderStrength(50)} /></>}
                    >
                        <ElasticSlider min={0} max={100} step={5} value={borderStrength} onChange={setBorderStrength} />
                        <div className="mt-1.5 flex justify-between text-2xs text-[var(--text-muted)] select-none">
                            <span>None</span><span>Default</span><span>High contrast</span>
                        </div>
                    </ThemeRow>
                </ThemeRows>
            </SettingSection>
        </div>
    );
}
