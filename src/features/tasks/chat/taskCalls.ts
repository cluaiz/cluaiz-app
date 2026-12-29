import { createElement } from 'react';
import type { ToolCallData } from '@cluaiz/ui/chat';
import type { Todo } from '../../../api/engine/todos/todos.api';
import { ChatTaskCard } from './ChatTaskCard';

/** The tool of the Engine with which a model works on the tasks of the person it talks to */
const TOOL = 'todos';
export type TaskDone = 'added' | 'changed' | 'moved' | 'completed' | 'deleted';
export interface TaskAnswer { done: TaskDone; task: Pick<Todo, 'id' | 'title' | 'version'> & Partial<Todo>; /** The one day of a repeating task that was moved or ticked off, and where it was moved to */ day?: string; date?: string; time?: string }

const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
/** What a call did to a task; null for a list, a refusal or a call that still runs. `done` is a sentence for the model that begins with the word. */
export function taskAnswer(call: Pick<ToolCallData, 'name' | 'result' | 'status'>): TaskAnswer | null {
    if (call.name !== TOOL || call.status !== 'completed' || !call.result) return null;
    let answer: unknown;
    try { answer = JSON.parse(call.result); } catch { return null; }
    if (!object(answer) || typeof answer.done !== 'string' || !object(answer.task)) return null;
    const { task } = answer, done = (['added', 'changed', 'moved', 'completed', 'deleted'] as const).find(word => (answer.done as string).startsWith(word));
    if (!done || typeof task.id !== 'string' || typeof task.title !== 'string' || typeof task.version !== 'number') return null;
    return { done, task: task as unknown as TaskAnswer['task'], ...Object.fromEntries((['day', 'date', 'time'] as const).flatMap(key => typeof answer[key] === 'string' ? [[key, answer[key]]] : [])) };
}

/** The tool rows of an answer, with a card for each task that was made or changed. Of several calls on one task the last has the card. Without any the same list comes back. */
export function withTasks<Call extends ToolCallData>(calls: Call[] | undefined): (Call | ToolCallData)[] | undefined {
    if (!calls?.some(call => call.name === TOOL)) return calls;
    const answers = calls.map(taskAnswer);
    return calls.map((call, at) => {
        if (call.name !== TOOL) return call;
        const answer = answers[at], later = answer && answers.slice(at + 1).some(other => other?.task.id === answer.task.id);
        return { ...call, title: 'Tasks', ...(answer && !later && { card: createElement(ChatTaskCard, { answer }) }) };
    });
}
