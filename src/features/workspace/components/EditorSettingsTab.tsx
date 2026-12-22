import { useMemo, useState } from 'react';
import { Tabs } from '@cluaiz/ui/navigation';
import { ToggleSwitch, ElasticSlider } from '@cluaiz/ui/choice';
import { Dropdown } from '@cluaiz/ui/select';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { RotateCcw, Search } from '@cluaiz/ui/icon/lucide';
import { useEditorSettingsStore, type EditorThemeChoice } from '../../../store/workspace/useEditorSettingsStore';

type SettingsSection = 'typography' | 'display' | 'editing' | 'theme';

const FONT_OPTIONS = [
    { value: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, Menlo, monospace", label: 'JetBrains Mono' },
    { value: "'Fira Code', Consolas, monospace", label: 'Fira Code' },
    { value: "'Cascadia Code', Consolas, monospace", label: 'Cascadia Code' },
    { value: 'Consolas, Menlo, monospace', label: 'Consolas / Menlo' },
    { value: 'ui-monospace, SFMono-Regular, monospace', label: 'System Monospace' },
];

const EDITOR_THEME_OPTIONS: { value: EditorThemeChoice; label: string }[] = [
    { value: 'auto', label: 'Auto (Follow App)' },
    { value: 'dark', label: 'OLED Black' },
    { value: 'cyberpunk', label: 'Cyberpunk' },
    { value: 'matrix', label: 'Matrix' },
    { value: 'pixel', label: 'Pixel' },
    { value: 'light', label: 'Cluaiz Light' },
    { value: 'vs-dark', label: 'VS Code Dark' },
    { value: 'vs', label: 'VS Code Light' },
    { value: 'hc-black', label: 'High Contrast Dark' },
];

interface SettingDef {
    id: string;
    section: SettingsSection;
    label: string;
    hint?: string;
    control: React.ReactNode;
}

/** VS Code-style Editor Settings tab: left section sidebar + right searchable settings list. */
export function EditorSettingsTab() {
    const [section, setSection] = useState<SettingsSection>('typography');
    const [query, setQuery] = useState('');
    const settings = useEditorSettingsStore();

    const allSettings = useMemo<SettingDef[]>(() => [
        // Typography
        {
            id: 'fontFamily',
            section: 'typography',
            label: 'Font Family',
            hint: 'Code font used inside the Monaco editor',
            control: <Dropdown value={settings.fontFamily} onChange={v => settings.update('fontFamily', v)} options={FONT_OPTIONS} />,
        },
        {
            id: 'fontSize',
            section: 'typography',
            label: `Font Size (${settings.fontSize}px)`,
            hint: 'Controls the font size in pixels',
            control: (
                <div className="w-40">
                    <ElasticSlider value={settings.fontSize} min={10} max={24} step={1} onChange={v => settings.update('fontSize', v)} />
                </div>
            ),
        },
        {
            id: 'letterSpacing',
            section: 'typography',
            label: `Letter Spacing (${settings.letterSpacing}px)`,
            hint: 'Controls the letter spacing in pixels',
            control: (
                <div className="w-40">
                    <ElasticSlider value={settings.letterSpacing} min={0} max={2} step={0.25} onChange={v => settings.update('letterSpacing', v)} />
                </div>
            ),
        },
        {
            id: 'lineHeight',
            section: 'typography',
            label: 'Line Height',
            hint: '0 uses Monaco automatic line height',
            control: (
                <Dropdown
                    value={String(settings.lineHeight)}
                    onChange={v => settings.update('lineHeight', Number(v))}
                    options={[
                        { value: '0', label: 'Auto' },
                        { value: '18', label: '18px' },
                        { value: '20', label: '20px' },
                        { value: '22', label: '22px' },
                        { value: '24', label: '24px' },
                        { value: '28', label: '28px' },
                    ]}
                />
            ),
        },
        {
            id: 'fontLigatures',
            section: 'typography',
            label: 'Font Ligatures',
            hint: 'Render =>, !=, === as font ligatures',
            control: <ToggleSwitch active={settings.fontLigatures} onToggle={() => settings.update('fontLigatures', !settings.fontLigatures)} />,
        },
        // Display
        {
            id: 'wordWrap',
            section: 'display',
            label: 'Word Wrap',
            hint: 'Controls how long lines wrap across the editor',
            control: (
                <Dropdown
                    value={settings.wordWrap}
                    onChange={v => settings.update('wordWrap', v as typeof settings.wordWrap)}
                    options={[
                        { value: 'on', label: 'On' },
                        { value: 'off', label: 'Off' },
                        { value: 'wordWrapColumn', label: 'Column' },
                        { value: 'bounded', label: 'Bounded' },
                    ]}
                />
            ),
        },
        {
            id: 'lineNumbers',
            section: 'display',
            label: 'Line Numbers',
            hint: 'Controls the display of line numbers',
            control: (
                <Dropdown
                    value={settings.lineNumbers}
                    onChange={v => settings.update('lineNumbers', v as typeof settings.lineNumbers)}
                    options={[
                        { value: 'on', label: 'On' },
                        { value: 'relative', label: 'Relative' },
                        { value: 'off', label: 'Off' },
                    ]}
                />
            ),
        },
        {
            id: 'renderWhitespace',
            section: 'display',
            label: 'Render Whitespace',
            hint: 'Controls how the editor renders whitespace characters',
            control: (
                <Dropdown
                    value={settings.renderWhitespace}
                    onChange={v => settings.update('renderWhitespace', v as typeof settings.renderWhitespace)}
                    options={[
                        { value: 'none', label: 'None' },
                        { value: 'selection', label: 'Selection' },
                        { value: 'boundary', label: 'Boundary' },
                        { value: 'all', label: 'All' },
                    ]}
                />
            ),
        },
        {
            id: 'minimap',
            section: 'display',
            label: 'Minimap',
            hint: 'Show code overview strip on the right side',
            control: <ToggleSwitch active={settings.minimap} onToggle={() => settings.update('minimap', !settings.minimap)} />,
        },
        {
            id: 'stickyScroll',
            section: 'display',
            label: 'Sticky Scroll',
            hint: 'Pin active function or block header while scrolling',
            control: <ToggleSwitch active={settings.stickyScroll} onToggle={() => settings.update('stickyScroll', !settings.stickyScroll)} />,
        },
        {
            id: 'bracketPairColorization',
            section: 'display',
            label: 'Bracket Pair Colorization',
            hint: 'Color matching (), [], and {} pairs',
            control: <ToggleSwitch active={settings.bracketPairColorization} onToggle={() => settings.update('bracketPairColorization', !settings.bracketPairColorization)} />,
        },
        {
            id: 'indentGuides',
            section: 'display',
            label: 'Indent Guides',
            hint: 'Show vertical indentation guide lines',
            control: <ToggleSwitch active={settings.indentGuides} onToggle={() => settings.update('indentGuides', !settings.indentGuides)} />,
        },
        {
            id: 'folding',
            section: 'display',
            label: 'Code Folding',
            hint: 'Allow collapsing code blocks in the gutter',
            control: <ToggleSwitch active={settings.folding} onToggle={() => settings.update('folding', !settings.folding)} />,
        },
        {
            id: 'showStatusBar',
            section: 'display',
            label: 'Bottom Status Bar',
            hint: 'Show line, column, encoding, and language strip under the editor',
            control: <ToggleSwitch active={settings.showStatusBar} onToggle={() => settings.update('showStatusBar', !settings.showStatusBar)} />,
        },
        // Editing
        {
            id: 'tabSize',
            section: 'editing',
            label: 'Tab Size',
            hint: 'Number of spaces a tab is equal to',
            control: (
                <Dropdown
                    value={String(settings.tabSize)}
                    onChange={v => settings.update('tabSize', Number(v))}
                    options={[
                        { value: '2', label: '2 spaces' },
                        { value: '4', label: '4 spaces' },
                        { value: '8', label: '8 spaces' },
                    ]}
                />
            ),
        },
        {
            id: 'insertSpaces',
            section: 'editing',
            label: 'Insert Spaces',
            hint: 'Insert spaces when pressing Tab',
            control: <ToggleSwitch active={settings.insertSpaces} onToggle={() => settings.update('insertSpaces', !settings.insertSpaces)} />,
        },
        {
            id: 'cursorStyle',
            section: 'editing',
            label: 'Cursor Style',
            hint: 'Controls the cursor shape',
            control: (
                <Dropdown
                    value={settings.cursorStyle}
                    onChange={v => settings.update('cursorStyle', v as typeof settings.cursorStyle)}
                    options={[
                        { value: 'line', label: 'Line' },
                        { value: 'block', label: 'Block' },
                        { value: 'underline', label: 'Underline' },
                    ]}
                />
            ),
        },
        {
            id: 'cursorBlinking',
            section: 'editing',
            label: 'Cursor Blinking',
            hint: 'Controls the cursor animation style',
            control: (
                <Dropdown
                    value={settings.cursorBlinking}
                    onChange={v => settings.update('cursorBlinking', v as typeof settings.cursorBlinking)}
                    options={[
                        { value: 'smooth', label: 'Smooth' },
                        { value: 'blink', label: 'Blink' },
                        { value: 'phase', label: 'Phase' },
                        { value: 'expand', label: 'Expand' },
                        { value: 'solid', label: 'Solid' },
                    ]}
                />
            ),
        },
        {
            id: 'autoClosingBrackets',
            section: 'editing',
            label: 'Auto-Close Brackets',
            hint: 'Automatically close brackets after typing the opening bracket',
            control: (
                <Dropdown
                    value={settings.autoClosingBrackets}
                    onChange={v => settings.update('autoClosingBrackets', v as typeof settings.autoClosingBrackets)}
                    options={[
                        { value: 'always', label: 'Always' },
                        { value: 'languageDefined', label: 'Language defined' },
                        { value: 'beforeWhitespace', label: 'Before whitespace' },
                        { value: 'never', label: 'Never' },
                    ]}
                />
            ),
        },
        {
            id: 'quickSuggestions',
            section: 'editing',
            label: 'Quick Suggestions',
            hint: 'Inline IntelliSense autocomplete while typing',
            control: <ToggleSwitch active={settings.quickSuggestions} onToggle={() => settings.update('quickSuggestions', !settings.quickSuggestions)} />,
        },
        {
            id: 'formatOnPaste',
            section: 'editing',
            label: 'Format on Paste',
            hint: 'Automatically format pasted code',
            control: <ToggleSwitch active={settings.formatOnPaste} onToggle={() => settings.update('formatOnPaste', !settings.formatOnPaste)} />,
        },
        {
            id: 'formatOnType',
            section: 'editing',
            label: 'Format on Type',
            hint: 'Automatically format lines after typing',
            control: <ToggleSwitch active={settings.formatOnType} onToggle={() => settings.update('formatOnType', !settings.formatOnType)} />,
        },
        {
            id: 'linkedEditing',
            section: 'editing',
            label: 'Linked Editing',
            hint: 'Auto-rename matching HTML/JSX tags',
            control: <ToggleSwitch active={settings.linkedEditing} onToggle={() => settings.update('linkedEditing', !settings.linkedEditing)} />,
        },
        {
            id: 'smoothScrolling',
            section: 'editing',
            label: 'Smooth Scrolling',
            hint: 'Animate scrolling inside the editor',
            control: <ToggleSwitch active={settings.smoothScrolling} onToggle={() => settings.update('smoothScrolling', !settings.smoothScrolling)} />,
        },
        {
            id: 'mouseWheelZoom',
            section: 'editing',
            label: 'Mouse Wheel Zoom',
            hint: 'Zoom editor font when holding Ctrl + Scroll',
            control: <ToggleSwitch active={settings.mouseWheelZoom} onToggle={() => settings.update('mouseWheelZoom', !settings.mouseWheelZoom)} />,
        },
        // Editor Theme (Monaco ONLY — never changes App UI theme)
        {
            id: 'editorTheme',
            section: 'theme',
            label: 'Code Editor Color Theme',
            hint: 'Changes syntax colors and background for the Monaco code editor only',
            control: (
                <Dropdown
                    value={settings.editorTheme}
                    onChange={v => settings.update('editorTheme', v as EditorThemeChoice)}
                    options={EDITOR_THEME_OPTIONS}
                />
            ),
        },
    ], [settings]);

    const q = query.trim().toLowerCase();
    const visibleSettings = q
        ? allSettings.filter(item => item.label.toLowerCase().includes(q) || (item.hint && item.hint.toLowerCase().includes(q)))
        : allSettings.filter(item => item.section === section);

    return (
        <div className="flex h-full min-h-0 flex-col bg-[var(--bg-primary)] font-sans select-text">
            {/* Top Search & Reset Bar */}
            <div className="flex shrink-0 items-center gap-md border-b border-[var(--border-color)] bg-[var(--bg-secondary)] px-xl py-md">
                <Input
                    sizeVariant="sm"
                    placeholder="Search editor settings…"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    leftIcon={<Search size={13} />}
                    clearable
                    onClear={() => setQuery('')}
                    wrapperClassName="max-w-md flex-1"
                />
                <Button variant="ghost" size="sm" onClick={settings.resetDefaults}>
                    <span className="inline-flex items-center gap-xs">
                        <RotateCcw size={13} />
                        Reset Defaults
                    </span>
                </Button>
            </div>

            {/* VS Code Style Split: Left Section Sidebar + Right Settings List */}
            <div className="flex min-h-0 flex-1 overflow-hidden">
                <aside className="w-48 shrink-0 border-r border-[var(--border-color)] bg-[var(--bg-secondary)]/40 p-md">
                    <Tabs
                        variant="sidebar"
                        size="sm"
                        aria-label="Editor settings categories"
                        value={section}
                        onChange={(next) => { setSection(next); setQuery(''); }}
                        items={[
                            { id: 'typography', label: 'Typography' },
                            { id: 'display', label: 'Display' },
                            { id: 'editing', label: 'Editing' },
                            { id: 'theme', label: 'Editor Theme' },
                        ]}
                    />
                </aside>

                <main className="min-w-0 flex-1 overflow-y-auto custom-scrollbar px-2xl py-lg">
                    <div className="mx-auto max-w-3xl">
                        {visibleSettings.length === 0 ? (
                            <p className="py-xl text-sm text-[var(--text-muted)]">No matching editor settings.</p>
                        ) : (
                            visibleSettings.map(item => (
                                <div
                                    key={item.id}
                                    className="flex items-center justify-between gap-lg border-b border-[var(--border-color)]/40 py-md last:border-b-0"
                                >
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium text-[var(--text-primary)]">{item.label}</p>
                                        {item.hint && <p className="mt-0.5 text-xs text-[var(--text-muted)]">{item.hint}</p>}
                                    </div>
                                    <div className="shrink-0">{item.control}</div>
                                </div>
                            ))
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
