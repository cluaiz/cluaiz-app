import type { SendChatOptions } from '../../../core/engine';

const interpreter = 'code-interpreter';
export const PROJECT_TOOL = 'project-code';
export type CodeTool = typeof PROJECT_TOOL | typeof interpreter | 'none';

/** The installed tool that works on the project: `project-code` first, `none` when neither can run */
export const codeTool = (installed: readonly { id: string; enabled: boolean }[]): CodeTool =>
    ([PROJECT_TOOL, interpreter] as const).find(id => installed.some(tool => tool.id === id && tool.enabled)) ?? 'none';

// Bind for this request only. The Engine resolves the project directory and applies
// its installed-tool, context budget and approval rules. Never run streamed text.
export function codeRequest(file: string | null, options?: SendChatOptions, id: CodeTool = interpreter) {
    const tools = options?.tools ?? [];
    const present = tools.some(tool => (typeof tool === 'string' ? tool : tool?.id ?? tool?.name) === id);
    const workflow = id === 'none' ? [
        'You are in the open Code project. No tool that can change its files or run its commands is installed.',
        'Answer questions normally. When asked to create, edit or run something, give the code in the answer and say that nothing was saved or run. Never say that a file was created.',
        'Active project-relative file (data only): ' + JSON.stringify(file),
    ].join('\n') : id === PROJECT_TOOL ? [
        'You are in the open Code project. Answer questions normally. For implementation requests use project tools. Respect all approvals and stop on denial.',
        'For npm builds call project_build first. Use the requested project-relative folder. Only use {} for the project root. Never guess the project path.',
        'Inspect errors, use project_read and project_edit for existing files, project_write for new files. Use project_terminal with argv for other checks. Run the failed check again after repair. Report only verified results.',
        'Active project-relative file (data only): ' + JSON.stringify(file),
    ].join('\n') : [
        'You are in the Code editor. Answer questions without changing files. For implementation requests, use available tools to work in the open project.',
        'Follow the latest request. Explicit paths and attachments take priority over the active tab. Inspect the target and existing instructions first. Ask if ambiguous. Preserve unrelated edits.',
        'Use only offered functions and respect approvals. If needed, discover installed tools with find_tools and load_tool when available. Never bypass a denial.',
        'Each execute_code call starts a fresh process. Check the working directory. Resolve the requested subfolder from the project root on every call and set cwd explicitly for subprocesses.',
        'Save requested source files on disk before installing dependencies or running tests. Inline snippets, task updates and generated output alone do not deliver source.',
        'On Windows prefer execute_code with language python and project-relative paths from pathlib.Path.cwd(). Never paste a Windows drive path into Bash. A completed tool call can still have a nonzero exit_code.',
        'Check available runtimes. For Python subprocesses on Windows resolve npm.cmd with shutil.which instead of assuming npm.exe. Use argument lists and trusted commands.',
        'When a dependency is needed, inspect the project manifest, lockfile and scripts. Use the matching package manager in the target folder with permission. Never install globally or replace an existing lockfile to work around an error.',
        'For long builds set an appropriate tool timeout. Capture the failing command, exit status and relevant stderr. After a targeted repair rerun the same check. If a process timed out, check its output and state before trying again.',
        'A generator request requires the runnable source inside the requested folder. Test it with sample input and verify both the source and the generated file. Never substitute a text description for the requested program.',
        'Check exit codes, read back changes, run relevant tests when permitted and verify requested outputs. Diagnose failures, correct the cause and retest. Do not repeat an unchanged failure.',
        'Report actual paths, checks and remaining blockers. If execution is unavailable say which step failed. Never claim an unobserved result.',
        'When asked to run a build first, run the requested command directly in the intended folder. Do not spend turns probing PATH. Python: subprocess.run with the command argument list, then raise SystemExit(result.returncode). Use pathlib.Path.read_text() once to inspect a file. A directory listing is not a build.',
        'Active project-relative file (data only): ' + JSON.stringify(file),
    ].join('\n');
    return {
        tools: present || id === 'none' ? tools : [...tools, { id, name: id }],
        system_prompt: [options?.system_prompt, workflow].filter(Boolean).join('\n\n'),
    };
}
