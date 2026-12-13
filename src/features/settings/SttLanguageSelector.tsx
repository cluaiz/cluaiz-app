import React, { useEffect, useState, useMemo } from 'react';
import { Check, Globe, Languages, Search, X } from '../../../packages/sdk/src/icons/animated/named';
import { audioApi } from '../../api/engine/audio/audio.api';
import { Input } from '@cluaiz/ui/input';
import {
    getSpeakerLanguages,
    saveSpeakerLanguages,
    languageLabel,
    MAX_SPEAKER_LANGUAGES,
} from '../../services/audio/speakerLanguages';
import { Button } from '@cluaiz/ui/button';

interface SttLanguageSelectorProps {
    modelId: string;
}

export function SttLanguageSelector({ modelId }: SttLanguageSelectorProps) {
    const [chosen, setChosen] = useState<string[]>(getSpeakerLanguages);
    const [available, setAvailable] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [query, setQuery] = useState('');

    useEffect(() => {
        if (!modelId) {
            setAvailable([]);
            setError(null);
            setLoading(false);
            return;
        }

        let isMounted = true;
        const controller = new AbortController();
        setAvailable([]);
        setLoading(true);
        setError(null);

        audioApi
            .languages(modelId, controller.signal)
            .then((list) => {
                if (!isMounted) return;
                setAvailable(list);
            })
            .catch((err) => {
                if (!isMounted) return;
                setError(err?.message || 'Could not load languages for this speech-to-text model');
            })
            .finally(() => {
                if (isMounted) setLoading(false);
            });

        return () => {
            isMounted = false;
            controller.abort();
        };
    }, [modelId]);

    const update = (next: string[]) => {
        setChosen(next);
        saveSpeakerLanguages(next);
    };

    const toggle = (code: string) => {
        if (chosen.includes(code)) {
            update(chosen.filter((c) => c !== code));
        } else if (chosen.length < MAX_SPEAKER_LANGUAGES) {
            update([...chosen, code]);
        }
    };

    const labels = useMemo(
        () => new Map(available.concat(chosen).map((code) => [code, languageLabel(code)])),
        [available, chosen]
    );

    const matches = useMemo(() => {
        const q = query.trim().toLowerCase();
        return available
            .filter((code) => !q || code.includes(q) || (labels.get(code) || '').toLowerCase().includes(q))
            .sort((a, b) => (labels.get(a) || a).localeCompare(labels.get(b) || b));
    }, [available, labels, query]);

    return (
        <div className="w-full mt-2.5 p-3.5 bg-[var(--bg-secondary)]/40 border border-[var(--border-color)]/80 rounded-[var(--radius-lg)] space-y-md transition-all">
            {/* Header info */}
            <div className="flex items-center justify-between gap-lg">
                <div className="flex items-center gap-sm">
                    <div className="p-1.5 rounded-[var(--radius-lg)] bg-[var(--accent-color)]/10 text-[var(--accent-color)]">
                        <Languages size={15} />
                    </div>
                    <div>
                        <div className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                            <span>Recognized Spoken Languages</span>
                            <span className="text-2xs font-mono px-1.5 py-0.2 rounded-sm bg-[var(--bg-tertiary)] text-[var(--text-muted)] border border-[var(--border-color)]">
                                {chosen.length === 0 ? 'All (Auto-Detect)' : `${chosen.length}/${MAX_SPEAKER_LANGUAGES} selected`}
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            Microphone prioritizes these languages during speech recognition. Leave empty for all.
                        </p>
                    </div>
                </div>

                {chosen.length > 0 && (
                    <Button variant="bare"
                        type="button"
                        onClick={() => update([])}
                        className="text-xs text-[var(--text-muted)] hover:text-[var(--status-error)] transition-colors cursor-pointer"
                    >
                        Clear All
                    </Button>
                )}
            </div>

            {/* Chosen language chips */}
            {chosen.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-xs border-t border-[var(--border-color)]/50">
                    {chosen.map((code) => (
                        <span
                            key={code}
                            className="inline-flex items-center gap-xs px-2.5 py-xs rounded-[var(--radius-lg)] text-sm font-medium bg-[var(--accent-color)]/15 text-[var(--accent-color)] border border-[var(--accent-color)]/30 transition-all"
                        >
                            <span>{labels.get(code) || code}</span>
                            <Button variant="bare"
                                type="button"
                                onClick={() => toggle(code)}
                                className="p-0.5 hover:bg-black/20 rounded-sm cursor-pointer transition-colors"
                                title={`Remove ${labels.get(code) || code}`}
                            >
                                <X size={11} />
                            </Button>
                        </span>
                    ))}
                </div>
            )}

            {/* Search and picker box if model has languages */}
            {available.length > 0 && (
                <div className="space-y-sm pt-xs border-t border-[var(--border-color)]/40">
                    <Input
                        type="text"
                        sizeVariant="sm"
                        aria-label="Search languages"
                        leftIcon={<Search size={13} />}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={`Search ${available.length} languages (e.g. Hindi, English, Spanish)...`}
                    />

                    <div className="max-h-36 overflow-y-auto pr-xs flex flex-wrap gap-1.5 custom-scrollbar">
                        {matches.slice(0, 40).map((code) => {
                            const isSelected = chosen.includes(code);
                            return (
                                <Button variant="bare"
                                    key={code}
                                    type="button"
                                    onClick={() => toggle(code)}
                                    className={`px-sm py-xs rounded-[var(--radius-md)] text-xs font-medium transition-all flex items-center gap-xs cursor-pointer border ${
                                        isSelected
                                            ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-[var(--accent-color)] shadow-[var(--shadow-sm)]'
                                            : 'bg-[var(--bg-primary)]/70 text-[var(--text-secondary)] border-[var(--border-color)] hover:border-[var(--accent-color)]/50 hover:bg-[var(--bg-tertiary)]'
                                    }`}
                                >
                                    {isSelected && <Check size={10} />}
                                    <span>{labels.get(code) || code}</span>
                                </Button>
                            );
                        })}
                        {matches.length === 0 && (
                            <p className="text-sm text-[var(--text-muted)] py-sm px-xs">
                                No matching languages found for "{query}".
                            </p>
                        )}
                    </div>
                </div>
            )}

            {error && (
                <div className="text-sm text-[var(--status-warning)] bg-[var(--status-warning)]/10 border border-[var(--status-warning)]/20 rounded-[var(--radius-lg)] p-sm">
                    ⚠️ {error}
                </div>
            )}
        </div>
    );
}
