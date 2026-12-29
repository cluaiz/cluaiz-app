import { useId, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Calendar, Dropdown, DropdownItem, type DropdownEntry } from '@cluaiz/ui/select';
import { Bell, CalendarDays, Folder, Repeat as RepeatIcon, Trash2, User } from '@cluaiz/ui/icon';
import type { Todo, TodoFields } from '../../api/engine/todos/todos.api';
import { addDays, dateOf, dayOf, dayWords, timeWords } from './days';
import { readRepeat, repeatWords, UNIT_WORDS, WEEK, weekdayOf, writeRepeat, type Repeat, type RepeatUnit } from './repeat';
import { remindWords, REMIND_CHOICES } from './remind';
import { change, create, moveTo, remove } from './taskActions';
import { TimeField } from './TimeField';
import { useTasksStore } from './tasksStore';
import type { TaskRow } from './taskRows';

/** Far enough for any plan: the Calendar wants a last day */
const YEARS = 10;

function DateField({ day, onChange, optional = true, name = 'Day', none = 'No day' }: { day: string | null; onChange: (day: string | null) => void; optional?: boolean; name?: string; none?: string }) {
    const today = dayOf(Date.now()), week = addDays(today, 7);
    return <Dropdown size="sm" trigger="chip" popupRole="dialog" icon={CalendarDays} label={day ? dayWords(day, today) : none} aria-label={`${name}: ${day ? dayWords(day, today) : 'none'}`}>
        {({ close }) => {
            const pick = (next: string | null) => { onChange(next); close(); };
            return <div>
                <DropdownItem selected={day === today} onClick={() => pick(today)}>Today</DropdownItem>
                <DropdownItem selected={day === addDays(today, 1)} onClick={() => pick(addDays(today, 1))}>Tomorrow</DropdownItem>
                <DropdownItem selected={day === week} onClick={() => pick(week)}>In a week, {dateOf(week).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}</DropdownItem>
                {optional && <DropdownItem selected={!day} onClick={() => pick(null)}>{none}</DropdownItem>}
                <Calendar mode="single" date={dateOf(day ?? today)} maxDate={new Date(new Date().getFullYear() + YEARS, 11, 31)} onDateChange={date => pick(dayOf(date))} />
            </div>;
        }}
    </Dropdown>;
}

const NONE = 'none', OWN = 'own', KEPT = 'kept';
function repeatChoices(day: string, rule: string | null, asSet: string): { options: DropdownEntry[]; value: string } {
    const rules = ['FREQ=DAILY', 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', `FREQ=WEEKLY;BYDAY=${weekdayOf(day)}`, 'FREQ=MONTHLY', 'FREQ=YEARLY'];
    const label = (one: string) => one === 'FREQ=MONTHLY' ? `Every month on day ${Number(day.slice(8))}` : one === 'FREQ=YEARLY' ? `Every year on ${dateOf(day).toLocaleDateString([], { day: 'numeric', month: 'long' })}` : repeatWords(one);
    const unreadable = Boolean(rule) && !readRepeat(rule);
    return { value: !rule ? NONE : unreadable ? KEPT : rules.includes(rule) ? rule : OWN,
        options: [{ value: NONE, label: 'Does not repeat' }, ...rules.map(value => ({ value, label: label(value) })), ...(unreadable ? [{ value: KEPT, label: asSet }] : []), { value: OWN, label: 'Own rhythm' }] };
}

/** "Every 2 weeks on Mon and Thu until 3 March", in one line of small fields */
function OwnRepeat({ value, day, onChange }: { value: Repeat; day: string; onChange: (next: Repeat) => void }) {
    const put = (part: Partial<Repeat>) => onChange({ ...value, ...part });
    return <div className="flex flex-wrap items-center gap-sm text-sm text-[var(--text-secondary)]">
        Every
        <Input sizeVariant="sm" type="number" min={1} max={99} aria-label="How many" wrapperClassName="!w-16" value={value.every} onChange={event => put({ every: Math.min(99, Math.max(1, Number(event.target.value) || 1)) })} />
        <Dropdown size="sm" aria-label="Days, weeks, months or years" value={value.unit} onChange={next => put({ unit: next as RepeatUnit, days: next === 'WEEKLY' ? [weekdayOf(day)] : [] })}
            options={Object.entries(UNIT_WORDS).map(([unit, [one, many]]) => ({ value: unit, label: value.every === 1 ? one : many }))} />
        {value.unit === 'WEEKLY' && <span role="group" aria-label="Weekdays" className="flex gap-0.5">{WEEK.map((code, at) => {
            const on = value.days.includes(code), date = new Date(2024, 0, at + 1);
            return <Button key={code} type="button" size="icon" variant={on ? 'secondary' : 'ghost'} aria-pressed={on} aria-label={date.toLocaleDateString([], { weekday: 'long' })} className={on ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}
                onClick={() => { const days = on ? value.days.filter(one => one !== code) : [...value.days, code]; if (days.length) put({ days }); }}>{date.toLocaleDateString([], { weekday: 'narrow' })}</Button>;
        })}</span>}
        until
        <DateField name="Last day" none="No end" day={value.until ?? null} onChange={until => put({ until: until ? until < day ? day : until : undefined })} />
    </div>;
}

export interface TaskFormProps {
    /** The task that is changed; without it a new one is made */
    row?: TaskRow;
    day?: string | null;
    time?: string | null;
    /** The project a new one belongs to */
    home?: string | null;
    /** A page of one project: the task stays there */
    fixedHome?: boolean;
    onDone: () => void;
}

/** A task, new or changed, in its place on the page. Only the title is needed. */
export function TaskForm({ row, day: atDay = null, time: atTime = null, home = null, fixedHome, onDone }: TaskFormProps) {
    const todo = row?.todo, projects = useTasksStore(state => state.projects);
    const [title, setTitle] = useState(row?.title ?? ''), [note, setNote] = useState(todo?.note ?? '');
    const [day, setDay] = useState<string | null>(row ? row.day ?? null : atDay), [time, setTime] = useState<string | null>(row ? row.time ?? null : atTime);
    const [rule, setRule] = useState<string | null>(todo?.repeat ?? null), [remind, setRemind] = useState<number[] | null>(todo?.remind ?? null);
    const [project, setProject] = useState<string | null>(todo ? todo.project_id ?? null : home), [own, setOwn] = useState(false);
    const [busy, setBusy] = useState(false), id = useId();
    const moved = Boolean(row) && (day !== (row!.day ?? null) || time !== (row!.time ?? null));
    /** A new time of a task that repeated before: for this day only, or for all */
    const asks = moved && Boolean(todo?.repeat) && rule === todo?.repeat && Boolean(day);
    const ruleWords = repeatWords(rule, rule === todo?.repeat ? todo?.repeat_text_parts : null);
    const { options, value } = repeatChoices(day ?? dayOf(Date.now()), rule, ruleWords), repeat = readRepeat(rule);
    const pickDay = (next: string | null) => { setDay(next); if (!next) { setTime(null); setRule(null); setRemind(null); } };
    const save = async (onlyThis = false) => {
        const name = title.trim();
        if (!name || busy) return;
        setBusy(true);
        const fields: TodoFields = !todo ? { ...(note.trim() && { note: note.trim() }), date: day, time, repeat: rule, remind, project_id: project } : {
            ...(name !== todo.title && { title: name }), ...(note.trim() !== (todo.note ?? '') && { note: note.trim() }), ...(rule !== (todo.repeat ?? null) && { repeat: rule }),
            ...(JSON.stringify(remind) !== JSON.stringify(todo.remind ?? null) && { remind }), ...(project !== (todo.project_id ?? null) && { project_id: project }),
            ...(moved && !onlyThis && { ...(day !== (row!.day ?? null) && { date: day }), time }),
        };
        const done = !todo ? await create({ ...fields, title: name })
            : (!Object.keys(fields).length || await change(todo, fields)) && (!onlyThis || await moveTo(row!, day!, time));
        setBusy(false);
        if (done) onDone();
    };
    const projectName = projects.find(one => one.id === project)?.name ?? 'Personal';
    return <form aria-label={todo ? `Change ${todo.title}` : 'New task'} className="space-y-md p-md" onClick={event => event.stopPropagation()}
        onSubmit={event => { event.preventDefault(); if (!asks) void save(); }} onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) { event.stopPropagation(); onDone(); } }}>
        <Input autoFocus aria-label="Title" placeholder="What has to be done?" value={title} maxLength={500} onChange={event => setTitle(event.target.value)} />
        <div className="flex flex-wrap items-center gap-sm">
            <DateField day={day} onChange={pickDay} optional={!rule} />
            {day && <TimeField label="Time; empty: the whole day" title="Empty: the whole day" value={time ?? ''} onChange={next => setTime(next || null)} />}
            {day && <Dropdown size="sm" trigger="chip" select="single" icon={RepeatIcon} label={ruleWords || 'Does not repeat'} aria-label={`Repeat: ${ruleWords || 'no'}`} value={own ? OWN : value} options={options}
                onChange={next => { setOwn(next === OWN); if (next === NONE) setRule(null); else if (next === OWN) { if (!repeat) setRule('FREQ=DAILY;INTERVAL=2'); } else if (next !== KEPT) setRule(next); }} />}
            {day && <Dropdown size="sm" trigger="chip" icon={Bell} label={remindWords(remind)} aria-label={`Reminder: ${remindWords(remind)}`} allowCustomInput customInputPlaceholder="Minutes before"
                values={remind === null ? ['default'] : remind.length ? remind.map(String) : [NONE]} onValuesChange={next => {
                    const added = next.find(one => !(remind === null ? ['default'] : remind.length ? remind.map(String) : [NONE]).includes(one));
                    if (added === 'default') return setRemind(null);
                    if (added === NONE) return setRemind([]);
                    const minutes = [...new Set(next.map(Number).filter(one => Number.isInteger(one) && one >= 0 && one <= 40_320))].sort((a, b) => a - b);
                    setRemind(minutes.length ? minutes : null);
                }} options={[{ value: 'default', label: 'As in Settings' }, { value: NONE, label: 'No reminder' }, { type: 'separator' },
                    ...[...new Set([...REMIND_CHOICES, ...remind ?? []])].sort((a, b) => a - b).map(minutes => ({ value: String(minutes), label: remindWords([minutes]) }))]} />}
            {!fixedHome && <Dropdown size="sm" trigger="chip" select="single" icon={project ? Folder : User} label={projectName} aria-label={`Project: ${projectName}`} value={project ?? ''} onChange={next => setProject(next || null)}
                options={[{ value: '', label: 'Personal' }, ...projects.map(one => ({ value: one.id, label: one.name }))]} />}
        </div>
        {day && rule && repeat && (own || value === OWN) && <OwnRepeat value={repeat} day={day} onChange={next => setRule(writeRepeat(next))} />}
        <TextArea aria-label="Note" placeholder="Note" rows={2} maxLength={10_000} value={note} onChange={event => setNote(event.target.value)} />
        <div className="flex flex-wrap items-center gap-sm">
            {asks ? <>
                <span id={id} className="text-sm text-[var(--text-secondary)]">Move to {dayWords(day!, dayOf(Date.now()))}{time ? `, ${timeWords(time)}` : ''}:</span>
                <Button type="button" size="sm" disabled={!title.trim() || busy} aria-describedby={id} onClick={() => void save(true)}>Only this day</Button>
                <Button type="button" size="sm" variant="secondary" disabled={!title.trim() || busy} aria-describedby={id} onClick={() => void save()}>Every time</Button>
            </> : <Button type="submit" size="sm" disabled={!title.trim() || busy}>{todo ? 'Save' : 'Add task'}</Button>}
            <Button type="button" size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
            {todo && <DeleteButton todo={todo} onDone={onDone} />}
        </div>
    </form>;
}

const DeleteButton = ({ todo, onDone }: { todo: Todo; onDone: () => void }) =>
    <Button type="button" size="sm" variant="ghost" className="ml-auto gap-xs" onClick={async () => { if (await remove(todo)) onDone(); }}><Trash2 size={14} aria-hidden="true" />{todo.repeat ? 'Delete every time' : 'Delete'}</Button>;
