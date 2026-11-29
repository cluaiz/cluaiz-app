import vs2015Css from 'highlight.js/styles/vs2015.css?inline';
import githubDarkCss from 'highlight.js/styles/github-dark.css?inline';
import githubCss from 'highlight.js/styles/github.css?inline';
import atomDarkCss from 'highlight.js/styles/atom-one-dark.css?inline';
import atomLightCss from 'highlight.js/styles/atom-one-light.css?inline';
import monokaiCss from 'highlight.js/styles/monokai.css?inline';
import nordCss from 'highlight.js/styles/nord.css?inline';
import tokyoCss from 'highlight.js/styles/tokyo-night-dark.css?inline';

/**
 * Colour sets for code blocks in chat (highlight.js styles, bundled as text). ThemeProvider puts the chosen one
 * in a single <style> element and sets --code-bg / --code-fg, which the code block uses for its body, so the
 * whole block takes the set's colours (not only the words). 'auto' follows the App theme and keeps the App's
 * own background. Dark App themes offer only the dark sets; light App themes offer all of them.
 * bg and fg are copied from each style's `.hljs` rule.
 */
export interface CodeTheme { id: string; label: string; dark?: boolean; css?: string; bg?: string; fg?: string }

export const CODE_THEMES: CodeTheme[] = [
    { id: 'auto', label: 'Match theme' },
    { id: 'vs2015', label: 'VS Dark', dark: true, css: vs2015Css, bg: '#1E1E1E', fg: '#DCDCDC' },
    { id: 'github-dark', label: 'GitHub Dark', dark: true, css: githubDarkCss, bg: '#0d1117', fg: '#c9d1d9' },
    { id: 'atom-one-dark', label: 'One Dark', dark: true, css: atomDarkCss, bg: '#282c34', fg: '#abb2bf' },
    { id: 'monokai', label: 'Monokai', dark: true, css: monokaiCss, bg: '#272822', fg: '#dddddd' },
    { id: 'nord', label: 'Nord', dark: true, css: nordCss, bg: '#2E3440', fg: '#D8DEE9' },
    { id: 'tokyo-night-dark', label: 'Tokyo Night', dark: true, css: tokyoCss, bg: '#1a1b26', fg: '#9aa5ce' },
    { id: 'github', label: 'GitHub Light', dark: false, css: githubCss, bg: '#ffffff', fg: '#24292e' },
    { id: 'atom-one-light', label: 'One Light', dark: false, css: atomLightCss, bg: '#fafafa', fg: '#383a42' },
];

/** Sets offered for an App theme: 'auto' and the dark sets on dark themes, every set on light themes */
export function codeThemesFor(darkTheme: boolean): CodeTheme[] {
    return CODE_THEMES.filter(item => !darkTheme || item.id === 'auto' || item.dark);
}

/**
 * The set used for a saved choice. 'auto', an unknown id, or a light set saved while a dark App theme is on
 * gives VS Dark on dark themes and GitHub Light on light ones. `custom` is false for those, so the block keeps
 * the App's own background.
 */
export function resolveCodeTheme(id: string, darkTheme: boolean): { theme: CodeTheme; custom: boolean } {
    const chosen = codeThemesFor(darkTheme).find(item => item.id === id && item.css);
    if (chosen) return { theme: chosen, custom: true };
    return { theme: CODE_THEMES.find(item => item.id === (darkTheme ? 'vs2015' : 'github'))!, custom: false };
}
