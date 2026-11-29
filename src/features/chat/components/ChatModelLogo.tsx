import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icons as AnimatedIcons } from '../../../components/animate-ui/icons';
import { modelCatalogue, type PublicModel } from '../../../api/catalogue/models';
import { providerLogo } from '../../../api/catalogue/providers';
import type { ModelRegistryEntry } from '../../../api/engine/models/models.types';
import { ThemedLogo } from '../../extensions/ProviderLogo';
import { catalogueImage } from '../../extensions/catalogueView';
import { useCatalogue } from '../../extensions/useCatalogue';
const { Cloud } = AnimatedIcons;

const SIZE = 'w-4 h-4 shrink-0';

/** The words of a name, lower case, without digits or marks ('Qwen3.8-4B-GGUF' -> qwen, b, gguf) */
const words = (value: unknown) => typeof value === 'string' ? value.toLowerCase().match(/[a-z]+/g) ?? [] : [];
/** The leading word of a repository's model name ('unsloth/Llama-3.2-3B-Instruct-GGUF' -> llama) */
const leadWord = (repo: string) => words(repo.slice(repo.lastIndexOf('/') + 1))[0] ?? '';
const title = (word: string) => word ? word[0].toUpperCase() + word.slice(1) : '';

/** First letter of the family in a rounded tile, used when no logo image exists or it fails to load */
function Monogram({ label }: { label: string }) {
    return (
        <span aria-hidden="true" className={`${SIZE} rounded-[4px] bg-[var(--bg-tertiary)] text-[var(--text-secondary)] text-px-9 font-bold leading-none flex items-center justify-center uppercase`}>
            {label.slice(0, 1) || '?'}
        </span>
    );
}

/** A catalogue logo as a plain image, as the catalogue cards draw it (its host sends no CORS header, so it cannot be
 * read for the one-colour check); a missing or broken one falls back to the family's first letter */
function LocalLogo({ url, label }: { url: string; label: string }) {
    const [failed, setFailed] = useState(false);
    useEffect(() => setFailed(false), [url]);
    return url && !failed ? <img src={url} alt="" aria-hidden="true" loading="lazy" referrerPolicy="no-referrer"
        className={`${SIZE} object-contain`} onError={() => setFailed(true)} />
        : <Monogram label={label} />;
}

export interface ModelFamily { key: string; label: string; logo: string; }

/**
 * Logo and family lookup for the model picker.
 *
 * A local model belongs to the catalogue family whose model it was downloaded from (same Hugging Face repository).
 * A model downloaded from another repository ('unsloth/Qwen3-4B-GGUF' when the catalogue lists other Qwen
 * repositories) is matched by name: the leading word of each catalogue repository and the family id are the
 * family's words, so 'qwen' in the model's repository, id or GGUF architecture finds the Qwen family. The catalogue
 * stays the only source of family names and logos; with no match the model's own leading word is its family and
 * its first letter stands in for the logo.
 *
 * A cloud model's logo is its maker's ("qwen" in "qwen/qwen3-32b") when models.dev has one, else its provider's;
 * its family is the leading word of the model name ('gemini-2.5-flash-lite' -> Gemini).
 */
export function useModelLogos() {
    const catalogue = useCatalogue(modelCatalogue.list);
    const models = catalogue.reply?.data;

    const families = useMemo(() => {
        const byWord = new Map<string, ModelFamily>();
        const byRepo = new Map<string, ModelFamily>();
        for (const model of (models ?? []) as PublicModel[]) {
            const family: ModelFamily = { key: model.familyId || model.family, label: model.family, logo: catalogueImage(model.logo || '') || '' };
            byRepo.set(model.repo.toLowerCase(), family);
            for (const word of [leadWord(model.repo), ...words(model.familyId)]) {
                if (word.length > 2 && !byWord.has(word)) byWord.set(word, family);
            }
        }
        return { byWord, byRepo };
    }, [models]);

    const localFamily = useCallback((entry?: ModelRegistryEntry): ModelFamily => {
        const repo = typeof entry?.huggingface_repo === 'string' ? entry.huggingface_repo : '';
        const exact = repo ? families.byRepo.get(repo.toLowerCase()) : undefined;
        if (exact) return exact;
        const own = [repo.slice(repo.lastIndexOf('/') + 1), entry?.id, entry?.metadata?.architecture];
        for (const word of own.flatMap(words)) {
            const family = families.byWord.get(word);
            if (family) return family;
        }
        const lead = words(own.find(Boolean))[0] ?? '';
        return { key: lead || 'other', label: title(lead) || 'Other', logo: '' };
    }, [families]);

    const local = useCallback((entry?: ModelRegistryEntry) => {
        const family = localFamily(entry);
        return <LocalLogo url={family.logo} label={family.label} />;
    }, [localFamily]);

    const cloudFamily = useCallback((model: string): ModelFamily => {
        const lead = words(model.slice(model.lastIndexOf('/') + 1))[0] ?? '';
        return { key: lead || 'other', label: title(lead) || 'Other', logo: '' };
    }, []);

    const cloud = useCallback((model: string, provider: string) => {
        const maker = model.includes('/') ? model.split('/')[0].toLowerCase() : '';
        return <ThemedLogo url={(maker && providerLogo(maker)) || providerLogo(provider)} boxed={false} className={SIZE}
            fallback={<Cloud size={13} className="shrink-0 text-[var(--accent-color)]" />} />;
    }, []);

    return { local, cloud, localFamily, cloudFamily };
}

/** Puts models of one family next to each other (first-seen family order, list order inside a family). */
export function groupByFamily<T>(items: T[], familyOf: (item: T) => ModelFamily): { family: ModelFamily; items: T[] }[] {
    const groups = new Map<string, { family: ModelFamily; items: T[] }>();
    for (const item of items) {
        const family = familyOf(item);
        const group = groups.get(family.key) ?? { family, items: [] };
        group.items.push(item);
        groups.set(family.key, group);
    }
    return [...groups.values()];
}
