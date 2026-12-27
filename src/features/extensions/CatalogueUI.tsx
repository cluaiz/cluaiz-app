import { useEffect, useState, type ReactNode } from 'react';
import type { IconComponent as LucideIcon } from '@cluaiz/ui/icon';
import { Badge } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Button } from '@cluaiz/ui/button';
import { catalogueImage } from './catalogueView';
import { Box, Check, Search, X } from '@cluaiz/ui/icon';

export function LogoBox({ large = false, children }: { large?: boolean; children: ReactNode }) {
  return <div className={`shrink-0 flex items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] ${large ? 'w-14 h-14' : 'w-10 h-10'}`}>
    {children}
  </div>;
}
export function CatalogueLogo({ source, name, base, icon: Icon = Box, large = false }: {
  source?: string; name: string; base?: string; icon?: LucideIcon; large?: boolean;
}) {
  const image = catalogueImage(source || '', base), [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [image]);
  return <LogoBox large={large}>
    {image && !failed ? <img src={image} alt={`${name} logo`} loading="lazy" referrerPolicy="no-referrer" className="w-4/5 h-4/5 object-contain" onError={() => setFailed(true)} />
      : <Icon className="w-5 h-5 text-[var(--text-secondary)]" aria-hidden="true" />}
  </LogoBox>;
}
/** The head of every item page: its icon, name, maker, what it does and what it is about; `children` are its buttons. */
export function CatalogueHero({ title, by, count, description, tags, logo, children }: {
  title: string; by?: string; count?: number; description?: string; tags: string[]; logo?: ReactNode; children?: ReactNode;
}) {
  return <header className="flex flex-col gap-lg sm:flex-row sm:items-start sm:gap-xl">
    {logo}
    <div className="min-w-0 flex-1 space-y-sm">
      <h1 className="text-3xl font-bold tracking-tight break-words text-[var(--text-primary)]">{title}</h1>
      {(by || count !== undefined) && <p className="text-base text-[var(--text-secondary)]">{[by, count !== undefined && `${count} ${count === 1 ? 'model' : 'models'}`].filter(Boolean).join(' · ')}</p>}
      {description && <p className="max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">{description}</p>}
      <CatalogueTags values={tags} />
    </div>
    {children && <div className="flex shrink-0 flex-wrap items-center gap-sm">{children}</div>}
  </header>;
}
/** Search, an optional filter menu, and sort above a family's model cards. */
export function CatalogueToolbar<Sort extends string>({ query, onQuery, placeholder, sort, sorts, onSort, filter }: {
  query: string; onQuery(value: string): void; placeholder: string; sort: Sort; sorts: Record<Sort, string>; onSort(value: Sort): void;
  filter?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-md pt-xs pb-xs">
    <div className="relative flex-1 max-w-sm">
      <Input value={query} onChange={event => onQuery(event.target.value)} placeholder={placeholder} sizeVariant="sm" leftIcon={<Search size={14} />}
        clearable onClear={() => onQuery('')} clearLabel="Clear search" />
    </div>
    <div className="relative flex items-center gap-sm self-end sm:self-auto">
      {filter}
      <Button variant="secondary" size="sm" onClick={() => setOpen(!open)} className="flex items-center gap-1.5 text-sm cursor-pointer">
        <span className="text-[var(--text-muted)]">Sort:</span>
        <span className="font-semibold text-[var(--text-primary)]">{sorts[sort]}</span>
      </Button>
      {open && <>
        <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
        <div className="absolute right-0 top-full mt-1.5 w-44 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-overlay)] z-40 py-xs text-sm overflow-hidden animate-in fade-in zoom-in-95 duration-fast">
          {(Object.keys(sorts) as Sort[]).map(option => <Button variant="bare" key={option} type="button" onClick={() => { onSort(option); setOpen(false); }}
            className={`w-full text-left px-md py-sm flex items-center justify-between hover:bg-[var(--bg-tertiary)] cursor-pointer transition-colors ${
              sort === option ? 'text-[var(--accent-color)] font-bold bg-[var(--bg-tertiary)]/50' : 'text-[var(--text-secondary)]'}`}>
            <span>{sorts[option]}</span>
            {sort === option && <Check size={12} />}
          </Button>)}
        </div>
      </>}
    </div>
  </div>;
}
/** Label and value pairs of a model's specifications. */
/** Quiet chips for a list in a details row (functions, keys, tasks) */
export function DetailChips({ values, mono = false }: { values: string[]; mono?: boolean }) {
  return <div className="flex flex-wrap gap-1.5">
    {values.map(value => <span key={value} className={`rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] px-sm py-0.5 text-xs text-[var(--text-secondary)] ${mono ? 'font-mono' : ''}`}>{value}</span>)}
  </div>;
}

/** A package's facts as label and value rows a new user can read; rows without a value are left out */
export function DetailRows({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="divide-y divide-[var(--border-color)]">
    {rows.filter(([, value]) => value !== '' && value !== null && value !== undefined && value !== false).map(([label, value]) =>
      <div key={label} className="grid gap-xs py-2.5 sm:grid-cols-[11rem_1fr] sm:gap-lg">
        <dt className="text-sm text-[var(--text-muted)]">{label}</dt>
        <dd className="min-w-0 text-base text-[var(--text-primary)] break-words">{value}</dd>
      </div>)}
  </dl>;
}

export function SpecList({ specs }: { specs: [string, ReactNode][] }) {
  return <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-lg gap-y-md">
    {specs.map(([label, value]) => <div key={label} className="min-w-0">
      <dt className="text-sm text-[var(--text-muted)]">{label}</dt>
      <dd className="text-base text-[var(--text-primary)] break-words mt-xs">{value}</dd>
    </div>)}
  </dl>;
}
/** A tag in plain letters: 'TEXT-TO-TEXT' and 'text-to-text' are 'Text to text'; a name such as 'GitHub' or 'PDF' stays */
export function tagLabel(value: string) {
  const tag = value.trim();
  if (!tag.includes('-') && (tag.length < 6 || (tag !== tag.toUpperCase() && tag !== tag.toLowerCase()))) return tag;
  const words = tag.replace(/-/g, ' ').toLowerCase();
  return words[0].toUpperCase() + words.slice(1);
}
export function CatalogueTags({ values }: { values: string[] }) {
  if (!values.length) return null;
  return <div className="flex flex-wrap gap-sm">{[...new Set(values.map(tagLabel))].slice(0, 6).map(value => <Badge key={value}>{value}</Badge>)}</div>;
}
export function CatalogueChips({ values, clear }: { values: { key: string; label: string; remove(): void }[]; clear(): void }) {
  if (!values.length) return null;
  return <div className="flex flex-wrap gap-sm items-center">{values.map(item => <Button key={item.key} variant="secondary" size="sm" onClick={item.remove}>{item.label}<X size={11} /></Button>)}
    <Button variant="ghost" size="sm" onClick={clear}>Clear filters</Button></div>;
}
