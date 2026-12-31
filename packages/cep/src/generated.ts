// AUTO-GENERATED from Cluaiz Engine openrpc.json (0.4.0, 206 methods).
// Do not edit by hand — run: node scripts/generate-cep-client.mjs

export const CEP_CONTRACT_VERSION = "0.4.0" as const;
export const CEP_METHOD_COUNT = 206 as const;

export interface CepMethodMeta {
    readonly group: string;
    readonly scope: string;
    readonly ownerOnly: boolean;
    readonly execution: string;
    readonly hasRequiredParams: boolean;
}

export interface CepParamsMap {
    "activity.day": { date?: string | null; kind?: string | null; org_id?: string | null };
    "activity.month": { month?: string | null };
    "activity.overview": Record<string, never>;
    "activity.rebuild": Record<string, never>;
    "agents.delete": { name: string; session_id: string };
    "agents.get": { name: string; session_id: string };
    "agents.list": { session_id: string };
    "agents.run": { max_tokens?: number | null; message: string; name: string; session_id: string };
    "agents.set": { agents?: string[] | null; description?: string | null; instructions?: string | null; model?: string | null; name: string; role?: string | null; session_id: string; skills?: string[] | null; tools?: unknown };
    "approvals.approve": { approval_id: string; feedback?: string | null; minutes?: number | null; remember?: string | null };
    "approvals.list": Record<string, never>;
    "approvals.reject": { approval_id: string; feedback?: string | null };
    "artifacts.delete": { id: string; mode?: unknown | null };
    "artifacts.get": { content?: boolean | null; id: string; version?: number | null };
    "artifacts.list": { after?: string | null; limit?: number | null; personal?: boolean; pinned?: boolean | null; project_id?: string | null; query?: string | null; starred?: boolean | null; type?: string | null };
    "artifacts.restore": { id: string; version: number };
    "artifacts.save": { data_base64?: string | null; extension: string; id?: string | null; key: string; message_id?: string | null; session_id: string; text?: string | null; title: string; type: string };
    "artifacts.separate": { id: string; version: number };
    "artifacts.update": { id: string; pinned?: boolean | null; starred?: boolean | null; title?: string | null };
    "audio.languages": { model?: string | null };
    "audio.run": { input_source: unknown; instruction?: string | null; keep_alive?: number | null; model?: string | null; parameters?: unknown | null; task?: string | null };
    "audio.voices": { model?: string | null };
    "automations.delete": { cancel_runs?: boolean | null; keep_runs?: boolean | null; mode?: unknown | null; name: string; project?: string | null };
    "automations.disable": { cancel_running?: boolean | null; name: string; project?: string | null; triggers?: string[] | null };
    "automations.draft": { automation?: unknown; format?: unknown | null; language?: string | null; model?: string | null; project?: string | null; request: string; rounds?: number | null; sample?: unknown; test?: boolean | null; tools?: string[] | null };
    "automations.enable": { folders_lead_to?: Record<string, unknown> | null; name: string; permissions_confirmed?: boolean | null; project?: string | null; triggers?: string[] | null };
    "automations.explain": { automation?: unknown; format?: unknown | null; language?: string | null; mode?: unknown | null; model?: string | null; name?: string | null; project?: string | null; text?: string | null };
    "automations.fix": { automation?: unknown; model?: string | null; note?: string | null; run_id?: string | null };
    "automations.get": { as?: unknown | null; name: string; project?: string | null };
    "automations.list": { enabled?: boolean | null; project?: string | null; query?: string | null; tag?: string | null };
    "automations.nodes": { catalog?: boolean | null; guide?: boolean | null; kind?: unknown | null; query?: string | null; schemas?: boolean | null };
    "automations.rerun_from": { automation_version?: unknown | null; from: string; inputs?: unknown; run_id: string };
    "automations.run": { automation?: unknown; concurrency?: unknown | null; dry_run?: boolean | null; folders_lead_to?: Record<string, unknown> | null; inputs?: unknown; mocks?: Record<string, unknown> | null; name?: string | null; permissions_confirmed?: boolean | null; project?: string | null; stream?: boolean | null; trigger?: unknown };
    "automations.run_get": { after?: string | null; io?: boolean | null; limit?: number | null; run_id: string; step?: string | null; steps?: boolean | null };
    "automations.runs": { after?: string | null; limit?: number | null; name?: string | null; personal?: boolean | null; project?: string | null; since?: string | null; status?: string[] | null };
    "automations.save": { automation?: unknown; enable?: boolean | null; folders_lead_to?: Record<string, unknown> | null; format?: unknown | null; overwrite?: boolean | null; permissions_confirmed?: boolean | null; project?: string | null; text?: string | null };
    "automations.schema": { short?: boolean | null; version?: string | null };
    "automations.validate": { automation?: unknown; format?: unknown | null; name?: string | null; project?: string | null; text?: string | null };
    "chat.cancel": { reason?: string | null; stream_id: string };
    "chat.set_tools": { chat_id: string; detach?: string[]; tools?: unknown[] };
    "chat.skip_reasoning": { reason?: string | null; stream_id: string };
    "chat.telemetry": { chat_id?: string | null; model?: string | null };
    "chat.tools": { chat_id: string };
    "config.get": { section?: unknown | null };
    "config.set": { patch: unknown; section: unknown };
    "context.jobs": Record<string, never>;
    "context.preview": { chat_id: string; request: unknown };
    "context.report": { chat_id: string; request_id: string };
    "context.reports": { chat_id: string };
    "embeddings.get": { include_vector?: boolean; session_id: string; target: string };
    "embeddings.put_document": { ref: string; session_id: string; text: string };
    "embeddings.reindex": { session_id?: string | null };
    "embeddings.retract_document": { ref: string; session_id: string };
    "embeddings.search": { k?: number | null; min_score?: number | null; org_id?: string | null; project_id?: string | null; query: string; session_id?: string | null; since?: string | null; sources?: string[]; user?: string | null };
    "embeddings.status": { session_id?: string | null };
    "fs.choose_folder": Record<string, never>;
    "fs.copy": { from: string; to: string };
    "fs.delete": { mode?: unknown | null; path: string };
    "fs.list": { path?: string | null; recursive?: boolean; root?: string | null };
    "fs.mkdir": { path: string };
    "fs.pick_folder": Record<string, never>;
    "fs.read": { binary?: boolean; path: string };
    "fs.rename": { from: string; to: string };
    "fs.write": { data_base64?: string | null; path: string; text?: string | null };
    "kv.clear": Record<string, never>;
    "kv.delete": { session_id: string };
    "kv.status": Record<string, never>;
    "models.delete": { mode?: unknown | null; model: string };
    "models.discard": { model: string };
    "models.download": { model: string };
    "models.embedding_room": { candidates?: unknown[] | null; chat_model?: string | null };
    "models.inspect": { file?: string | null; model: string };
    "models.list": { category?: unknown | null };
    "models.load": { model: string };
    "models.load_history": { from_seq?: number | null; limit?: number | null; model?: string | null };
    "models.unload": { all?: boolean | null; model?: string | null };
    "notes.confirm": { id: string };
    "notes.create": { chat_id?: string | null; kind?: string | null; pinned?: boolean; replaces?: string | null; scope?: string | null; text: string; user?: string | null };
    "notes.invalidate": { id: string };
    "notes.list": { chat_id?: string | null; kind?: string | null; scope?: string | null; status?: string | null; user?: string | null };
    "notes.move": { id: string };
    "notes.pin": { id: string; pinned: boolean };
    "orgs.add_member": { org_id: string; role?: string | null; user_id: string };
    "orgs.create": { name: string; org_id?: string | null };
    "orgs.delete": { org_id: string };
    "orgs.get": { org_id: string };
    "orgs.list": Record<string, never>;
    "orgs.remove_member": { org_id: string; role?: string | null; user_id: string };
    "orgs.update": { name?: string | null; org_id: string; rules?: string | null; settings?: unknown };
    "projects.create": { app?: unknown; name: string };
    "projects.get": { id: string };
    "projects.groups": Record<string, never>;
    "projects.link": { app?: unknown; name?: string | null; path: string };
    "projects.list": Record<string, never>;
    "projects.open": { id: string };
    "projects.set_groups": { groups: unknown };
    "projects.unlink": { id: string };
    "projects.update": { app?: unknown; id: string; name?: string | null; revision: number };
    "prompts.get": { id: string };
    "prompts.history": { id: string };
    "prompts.list": Record<string, never>;
    "prompts.reset": { id: string };
    "prompts.set": { id: string; text: string };
    "providers.delete": { name: string };
    "providers.list": Record<string, never>;
    "providers.models": { name: string };
    "providers.set": { api_key?: string | null; api_key_env?: string | null; base_url: string; model_updates?: Record<string, unknown> | null; models?: Record<string, unknown> | null; name: string };
    "providers.test": { kind?: string | null; model?: string | null; name: string; voice?: string | null };
    "rpc.discover": { group?: string | null };
    "security.access": { from?: string | null; ip?: string | null; key?: string | null; limit?: number | null; result?: string | null; to?: string | null };
    "security.alerts": { limit?: number | null; unread_only?: boolean };
    "security.alerts_read": { ids?: number[] };
    "security.summary": Record<string, never>;
    "sessions.create": { kind?: string | null; org_id?: string | null; project_id?: string | null; share?: string | null; title?: string | null };
    "sessions.delete": { mode?: unknown | null; session_id: string };
    "sessions.events": { from_seq?: number | null; limit?: number | null; session_id: string };
    "sessions.export": { session_id: string };
    "sessions.files": { after?: string | null; limit?: number | null; project_id?: string | null; query?: string | null; type?: string | null };
    "sessions.get_blob": { ref: string; session_id: string };
    "sessions.grants": { session_id: string };
    "sessions.header": { session_id: string };
    "sessions.import": { events: unknown[]; session_id: string };
    "sessions.index": { session_id: string };
    "sessions.item": { ref: string; session_id: string };
    "sessions.list": { kind?: string | string[] | null; limit?: number | null; org_id?: string | null; parent?: string | null; project_id?: string | null };
    "sessions.messages": { limit?: number | null; offset?: number | null; session_id: string };
    "sessions.page": { before_seq?: number | null; limit?: number | null; session_id: string };
    "sessions.put_blob": { base64: string; session_id: string };
    "sessions.put_messages": { messages: unknown[]; replace?: boolean; session_id: string; write_id?: string | null };
    "sessions.revoke_grants": { session_id: string; tool?: string | null };
    "sessions.search": { from?: string | null; limit?: number | null; query: string; scope?: string | null; session_id: string; to?: string | null; within_hours?: number | null };
    "sessions.set_header": { app?: unknown; members?: string[] | null; org_id?: string | null; project_id?: string | null; session_id: string; share?: string | null; title?: string | null };
    "storage.clean": Record<string, never>;
    "storage.copy": { from: string; session_ids?: string[] | null; to: string };
    "storage.session_config": Record<string, never>;
    "storage.set_rule": { id?: string | null; level: string; rule?: unknown };
    "storage.set_store": { connect_timeout_seconds?: number | null; database?: string | null; down_for_seconds?: number | null; kind: string; name: string; options?: Record<string, unknown>; token?: string | null; url?: string | null };
    "storage.status": Record<string, never>;
    "storage.switch_primary": { to: string };
    "storage.sync_now": Record<string, never>;
    "storage.sync_status": Record<string, never>;
    "storage.test_store": { name: string };
    "storage.unset_store": { name: string };
    "storage.usage": { kind?: unknown | null };
    "system.audit": { limit?: number | null };
    "system.backup": { with_kv?: boolean };
    "system.events": { after?: number | null; limit?: number | null; wait_ms?: number | null };
    "system.exec": { args?: string[]; background?: boolean | null; command?: string | null; interactive?: boolean | null; program?: string | null };
    "system.info": Record<string, never>;
    "system.live": Record<string, never>;
    "system.plan": { batch_tokens?: number | null; model: string; model_path?: string | null; n_ctx?: number | null; ram_buffer_gb?: number | null; vram_buffer_gb?: number | null };
    "system.ps": Record<string, never>;
    "system.terminal_input": { data: string; task_id: string };
    "system.update_check": Record<string, never>;
    "tasks.cancel": { task_id: string };
    "tasks.get": { after?: number | null; task_id: string };
    "tasks.list": Record<string, never>;
    "tasks.result": { task_id: string; wait_ms?: number | null };
    "tokens.create": { expires_at?: string | null; expires_in_days?: number | null; groups?: string[] | null; name?: string | null; rate_limits?: unknown[] | null; scopes?: string[] | null; sources?: string | null; user?: string | null };
    "tokens.list": Record<string, never>;
    "tokens.revoke": { index?: number | null; token?: string | null };
    "tokens.rotate": { expires_at?: string | null; expires_in_days?: number | null; index?: number | null; token?: string | null };
    "tokens.show": { index?: number | null; token?: string | null };
    "tools.cache": { kind: unknown; name?: string | null };
    "tools.call": { fn?: string | null; input: unknown; kind: unknown; name: string; settings?: Record<string, unknown> | null };
    "tools.clear_cache": { kind: unknown; name?: string | null };
    "tools.discover": { explain?: boolean; previous?: string | null; query: string };
    "tools.files": { kind: unknown; name: string };
    "tools.get_settings": { kind: unknown; name: string };
    "tools.install": { kind: unknown; name: string };
    "tools.list": { kind?: unknown | null };
    "tools.open_file": { kind: unknown; name: string; path?: string | null };
    "tools.read_file": { kind: unknown; name: string; path: string };
    "tools.set_settings": { kind: unknown; name: string; patch: unknown };
    "tools.uninstall": { kind: unknown; mode?: unknown | null; name: string };
    "tools.write_file": { kind: unknown; name: string; text: string };
    "usage.get": { format?: string | null; from: string; org_id?: string | null; to: string; user?: string | null };
    "users.list": Record<string, never>;
    "users.me": Record<string, never>;
    "users.switch": { org_id?: string | null };
    "voice.change": { call_id: string; lease_id: string; speed?: number | null; update_after_ms?: number | null };
    "voice.end": { call_id: string; cmd?: number | null; lease_id: string; request_id?: string | null };
    "voice.events": { after?: number | null; after_chunk?: number | null; call_id: string; generation?: number | null; lease_id: string; limit?: number | null; wait_ms?: number | null };
    "voice.input": { call_id: string; epoch: number; final: boolean; heard?: string[]; lease_id: string; pcm_b64: string; seq: number };
    "voice.interrupt": { call_id: string; cmd: number; generation: number; lease_id: string; reason: unknown; request_id: string; turn: number };
    "voice.pause": { call_id: string; cmd: number; lease_id: string; reason: unknown; request_id: string };
    "voice.played": { call_id: string; chunk: number; complete: boolean; generation: number; lease_id: string; samples: number };
    "voice.resume": { call_id: string; cmd: number; lease_id: string; request_id: string };
    "voice.start": { project_id?: string | null; request_id: string; session_id: string; settings: unknown; take_over?: boolean; version: number };
    "web.connect": { kind: string; methods: string[]; name: string; origin: string; parameter?: string | null; path?: string | null; secret: string };
    "web.connections": { path?: string | null };
    "web.crawl": { allowed_origins?: string[] | null; continuation?: unknown; depth?: number | null; exclude_paths?: string[] | null; include_paths?: string[] | null; max_chars?: number | null; max_pages?: number | null; path?: string | null; sitemap_url?: string | null; url: string };
    "web.disconnect": { name: string; path?: string | null };
    "web.read": { format?: string | null; max_chars?: number | null; path?: string | null; refresh?: unknown; url: string };
    "web.request": { connection?: string | null; form?: string[][] | null; headers?: Record<string, unknown> | null; json?: unknown; max_bytes?: number | null; method?: string | null; pagination?: unknown; path?: string | null; query?: string[][] | null; text?: string | null; timeout_ms?: number | null; url: string };
    "work.cancel": { project_id?: string | null; session_id: string; task_id: string };
    "work.list": { project_id?: string | null; session_id: string };
    "work.start": { agent?: string | null; agent_name?: string | null; approval_mode?: string | null; message: string; model?: string | null; project_id?: string | null; request_id: string; session_id: string; title?: string | null };
    "work.status": { project_id?: string | null; session_id: string; task_id: string };
    "workspace.forget": { name: string; path?: string | null };
    "workspace.get": Record<string, never>;
    "workspace.index": { path?: string | null };
    "workspace.item": { kind?: string | null; name: string; path?: string | null };
    "workspace.memory": { path?: string | null };
    "workspace.remember": { fact: string; name: string; path?: string | null; replaces?: string | null; source?: string | null };
    "workspace.set": { path: string };
}

export type CepMethodName = keyof CepParamsMap;

export const CEP_METHODS: Readonly<Record<CepMethodName, CepMethodMeta>> = Object.freeze({
    "activity.day": { group: "activity", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "activity.month": { group: "activity", scope: "read", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "activity.overview": { group: "activity", scope: "read", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "activity.rebuild": { group: "activity", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "agents.delete": { group: "agents", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "agents.get": { group: "agents", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "agents.list": { group: "agents", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "agents.run": { group: "agents", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "agents.set": { group: "agents", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "approvals.approve": { group: "approvals", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: true },
    "approvals.list": { group: "approvals", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "approvals.reject": { group: "approvals", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: true },
    "artifacts.delete": { group: "artifacts", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "artifacts.get": { group: "artifacts", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "artifacts.list": { group: "artifacts", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "artifacts.restore": { group: "artifacts", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "artifacts.save": { group: "artifacts", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "artifacts.separate": { group: "artifacts", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "artifacts.update": { group: "artifacts", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "audio.languages": { group: "audio", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "audio.run": { group: "audio", scope: "read", ownerOnly: false, execution: "task", hasRequiredParams: true },
    "audio.voices": { group: "audio", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "automations.delete": { group: "automations", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "automations.disable": { group: "automations", scope: "write", ownerOnly: true, execution: "sync", hasRequiredParams: true },
    "automations.draft": { group: "automations", scope: "exec", ownerOnly: false, execution: "task", hasRequiredParams: true },
    "automations.enable": { group: "automations", scope: "write", ownerOnly: true, execution: "sync", hasRequiredParams: true },
    "automations.explain": { group: "automations", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "automations.fix": { group: "automations", scope: "exec", ownerOnly: false, execution: "task", hasRequiredParams: false },
    "automations.get": { group: "automations", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "automations.list": { group: "automations", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "automations.nodes": { group: "automations", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "automations.rerun_from": { group: "automations", scope: "exec", ownerOnly: false, execution: "task", hasRequiredParams: true },
    "automations.run": { group: "automations", scope: "exec", ownerOnly: false, execution: "task", hasRequiredParams: false },
    "automations.run_get": { group: "automations", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "automations.runs": { group: "automations", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "automations.save": { group: "automations", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "automations.schema": { group: "automations", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "automations.validate": { group: "automations", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "chat.cancel": { group: "chat", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "chat.set_tools": { group: "chat", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "chat.skip_reasoning": { group: "chat", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "chat.telemetry": { group: "chat", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "chat.tools": { group: "chat", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "config.get": { group: "config", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "config.set": { group: "config", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "context.jobs": { group: "context", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "context.preview": { group: "context", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "context.report": { group: "context", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "context.reports": { group: "context", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "embeddings.get": { group: "embeddings", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "embeddings.put_document": { group: "embeddings", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "embeddings.reindex": { group: "embeddings", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "embeddings.retract_document": { group: "embeddings", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "embeddings.search": { group: "embeddings", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "embeddings.status": { group: "embeddings", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "fs.choose_folder": { group: "fs", scope: "read", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "fs.copy": { group: "fs", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "fs.delete": { group: "fs", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "fs.list": { group: "fs", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "fs.mkdir": { group: "fs", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "fs.pick_folder": { group: "fs", scope: "read", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "fs.read": { group: "fs", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "fs.rename": { group: "fs", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "fs.write": { group: "fs", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "kv.clear": { group: "kv", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "kv.delete": { group: "kv", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "kv.status": { group: "kv", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "models.delete": { group: "models", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "models.discard": { group: "models", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "models.download": { group: "models", scope: "write", ownerOnly: false, execution: "task", hasRequiredParams: true },
    "models.embedding_room": { group: "models", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "models.inspect": { group: "models", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "models.list": { group: "models", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "models.load": { group: "models", scope: "write", ownerOnly: false, execution: "task", hasRequiredParams: true },
    "models.load_history": { group: "models", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "models.unload": { group: "models", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "notes.confirm": { group: "notes", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "notes.create": { group: "notes", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "notes.invalidate": { group: "notes", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "notes.list": { group: "notes", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "notes.move": { group: "notes", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "notes.pin": { group: "notes", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "orgs.add_member": { group: "orgs", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "orgs.create": { group: "orgs", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "orgs.delete": { group: "orgs", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "orgs.get": { group: "orgs", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "orgs.list": { group: "orgs", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "orgs.remove_member": { group: "orgs", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "orgs.update": { group: "orgs", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "projects.create": { group: "projects", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "projects.get": { group: "projects", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "projects.groups": { group: "projects", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "projects.link": { group: "projects", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "projects.list": { group: "projects", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "projects.open": { group: "projects", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "projects.set_groups": { group: "projects", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "projects.unlink": { group: "projects", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "projects.update": { group: "projects", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "prompts.get": { group: "prompts", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "prompts.history": { group: "prompts", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "prompts.list": { group: "prompts", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "prompts.reset": { group: "prompts", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "prompts.set": { group: "prompts", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "providers.delete": { group: "providers", scope: "admin", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "providers.list": { group: "providers", scope: "admin", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "providers.models": { group: "providers", scope: "admin", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "providers.set": { group: "providers", scope: "admin", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "providers.test": { group: "providers", scope: "admin", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "rpc.discover": { group: "rpc", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "security.access": { group: "security", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "security.alerts": { group: "security", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "security.alerts_read": { group: "security", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "security.summary": { group: "security", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "sessions.create": { group: "sessions", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "sessions.delete": { group: "sessions", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.events": { group: "sessions", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.export": { group: "sessions", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.files": { group: "sessions", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "sessions.get_blob": { group: "sessions", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.grants": { group: "sessions", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.header": { group: "sessions", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.import": { group: "sessions", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.index": { group: "sessions", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.item": { group: "sessions", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.list": { group: "sessions", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "sessions.messages": { group: "sessions", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.page": { group: "sessions", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.put_blob": { group: "sessions", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.put_messages": { group: "sessions", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.revoke_grants": { group: "sessions", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.search": { group: "sessions", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "sessions.set_header": { group: "sessions", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "storage.clean": { group: "storage", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "storage.copy": { group: "storage", scope: "write", ownerOnly: true, execution: "task", hasRequiredParams: true },
    "storage.session_config": { group: "storage", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "storage.set_rule": { group: "storage", scope: "write", ownerOnly: true, execution: "sync", hasRequiredParams: true },
    "storage.set_store": { group: "storage", scope: "write", ownerOnly: true, execution: "sync", hasRequiredParams: true },
    "storage.status": { group: "storage", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "storage.switch_primary": { group: "storage", scope: "write", ownerOnly: true, execution: "task", hasRequiredParams: true },
    "storage.sync_now": { group: "storage", scope: "write", ownerOnly: false, execution: "task", hasRequiredParams: false },
    "storage.sync_status": { group: "storage", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "storage.test_store": { group: "storage", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "storage.unset_store": { group: "storage", scope: "write", ownerOnly: true, execution: "sync", hasRequiredParams: true },
    "storage.usage": { group: "storage", scope: "read", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "system.audit": { group: "system", scope: "admin", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "system.backup": { group: "system", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "system.events": { group: "system", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "system.exec": { group: "system", scope: "admin", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "system.info": { group: "system", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "system.live": { group: "system", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "system.plan": { group: "system", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "system.ps": { group: "system", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "system.terminal_input": { group: "system", scope: "admin", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "system.update_check": { group: "system", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "tasks.cancel": { group: "tasks", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "tasks.get": { group: "tasks", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "tasks.list": { group: "tasks", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "tasks.result": { group: "tasks", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "tokens.create": { group: "tokens", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "tokens.list": { group: "tokens", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "tokens.revoke": { group: "tokens", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "tokens.rotate": { group: "tokens", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "tokens.show": { group: "tokens", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "tools.cache": { group: "tools", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "tools.call": { group: "tools", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "tools.clear_cache": { group: "tools", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "tools.discover": { group: "tools", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "tools.files": { group: "tools", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "tools.get_settings": { group: "tools", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "tools.install": { group: "tools", scope: "write", ownerOnly: false, execution: "task", hasRequiredParams: true },
    "tools.list": { group: "tools", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "tools.open_file": { group: "tools", scope: "read", ownerOnly: true, execution: "sync", hasRequiredParams: true },
    "tools.read_file": { group: "tools", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "tools.set_settings": { group: "tools", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "tools.uninstall": { group: "tools", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "tools.write_file": { group: "tools", scope: "write", ownerOnly: true, execution: "sync", hasRequiredParams: true },
    "usage.get": { group: "usage", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "users.list": { group: "users", scope: "admin", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "users.me": { group: "users", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "users.switch": { group: "users", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "voice.change": { group: "voice", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "voice.end": { group: "voice", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "voice.events": { group: "voice", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "voice.input": { group: "voice", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "voice.interrupt": { group: "voice", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "voice.pause": { group: "voice", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "voice.played": { group: "voice", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "voice.resume": { group: "voice", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "voice.start": { group: "voice", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "web.connect": { group: "web", scope: "write", ownerOnly: true, execution: "sync", hasRequiredParams: true },
    "web.connections": { group: "web", scope: "read", ownerOnly: true, execution: "sync", hasRequiredParams: false },
    "web.crawl": { group: "web", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "web.disconnect": { group: "web", scope: "write", ownerOnly: true, execution: "sync", hasRequiredParams: true },
    "web.read": { group: "web", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "web.request": { group: "web", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "work.cancel": { group: "work", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "work.list": { group: "work", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "work.start": { group: "work", scope: "exec", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "work.status": { group: "work", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "workspace.forget": { group: "workspace", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "workspace.get": { group: "workspace", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "workspace.index": { group: "workspace", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "workspace.item": { group: "workspace", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "workspace.memory": { group: "workspace", scope: "read", ownerOnly: false, execution: "sync", hasRequiredParams: false },
    "workspace.remember": { group: "workspace", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
    "workspace.set": { group: "workspace", scope: "write", ownerOnly: false, execution: "sync", hasRequiredParams: true },
});

export type CepCaller = <T = unknown, M extends CepMethodName = CepMethodName>(
    method: M,
    params?: CepParamsMap[M],
) => Promise<T>;

export interface CepGroupsClient {
    activity: {
        /** The actions of one day, oldest first: model calls, tool steps, files, git commands, agent runs, automation runs, sessions */
        day<T = unknown>(params?: CepParamsMap["activity.day"]): Promise<T>;
        /** Totals of one month: actions by kind, tokens and time per model, agent, automation, tool, organisation, user and project, lines of code, commits and pushes */
        month<T = unknown>(params?: CepParamsMap["activity.month"]): Promise<T>;
        /** All-time totals, the same fields as a month */
        overview<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Makes every month's totals and the overview again from the day files */
        rebuild<T = unknown>(params?: Record<string, never>): Promise<T>;
    };
    agents: {
        /** Deletes an agent: its AGENT.md, its conversation and the agents inside it */
        delete<T = unknown>(params: CepParamsMap["agents.delete"]): Promise<T>;
        /** One agent of a session: its AGENT.md fields and system prompt */
        get<T = unknown>(params: CepParamsMap["agents.get"]): Promise<T>;
        /** The agents of a session (or of an agent, for its own agents) */
        list<T = unknown>(params: CepParamsMap["agents.list"]): Promise<T>;
        /** Sends an agent a message: it answers in its own conversation, with its AGENT.md as the system prompt after the organisation's and the session's rules; the run is recorded in the session */
        run<T = unknown>(params: CepParamsMap["agents.run"]): Promise<T>;
        /** Makes an agent in a session, or changes the fields sent; its conversation is a session inside the session */
        set<T = unknown>(params: CepParamsMap["agents.set"]): Promise<T>;
    };
    approvals: {
        /** Allows the waiting call; with remember chat, the tool also runs without asking in that chat for a while */
        approve<T = unknown>(params: CepParamsMap["approvals.approve"]): Promise<T>;
        /** Approval requests waiting for the owner */
        list<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Refuses the waiting call */
        reject<T = unknown>(params: CepParamsMap["approvals.reject"]): Promise<T>;
    };
    artifacts: {
        /** Deletes an item with all its versions */
        delete<T = unknown>(params: CepParamsMap["artifacts.delete"]): Promise<T>;
        /** One item with its versions and its content; the owner on this machine also gets the path of the file */
        get<T = unknown>(params: CepParamsMap["artifacts.get"]): Promise<T>;
        /** The items the caller may see, newest content first, in pages */
        list<T = unknown>(params?: CepParamsMap["artifacts.list"]): Promise<T>;
        /** Makes the content of an old version the newest version; the versions in between stay */
        restore<T = unknown>(params: CepParamsMap["artifacts.restore"]): Promise<T>;
        /** Saves something a chat made as an item of the caller: once per key and content, else as a new version or a new item */
        save<T = unknown>(params: CepParamsMap["artifacts.save"]): Promise<T>;
        /** Makes one version of an item an item of its own; the other versions stay */
        separate<T = unknown>(params: CepParamsMap["artifacts.separate"]): Promise<T>;
        /** Renames an item, or sets the caller's own star or pin on it */
        update<T = unknown>(params: CepParamsMap["artifacts.update"]): Promise<T>;
    };
    audio: {
        /** Languages declared by the selected transcription model */
        languages<T = unknown>(params?: CepParamsMap["audio.languages"]): Promise<T>;
        /** Run the existing speech/transcription executor; chunks are task events */
        run<T = unknown>(params: CepParamsMap["audio.run"]): Promise<T>;
        /** Voice inventory and speech capabilities without loading weights */
        voices<T = unknown>(params?: CepParamsMap["audio.voices"]): Promise<T>;
    };
    automations: {
        /** Removes an automation file, and its runs unless kept */
        delete<T = unknown>(params: CepParamsMap["automations.delete"]): Promise<T>;
        /** Turns an automation's triggers off; runs in progress go on unless cancelled */
        disable<T = unknown>(params: CepParamsMap["automations.disable"]): Promise<T>;
        /** Writes an automation from a description, using only what is installed; checks it and can test it; does not save */
        draft<T = unknown>(params: CepParamsMap["automations.draft"]): Promise<T>;
        /** Turns an automation's triggers on; confirms new permissions of a changed file */
        enable<T = unknown>(params: CepParamsMap["automations.enable"]): Promise<T>;
        /** An automation in plain words: what starts it, what each step does, what it may touch */
        explain<T = unknown>(params?: CepParamsMap["automations.explain"]): Promise<T>;
        /** Proposes a change to an automation from a failed run or from validation problems; does not save */
        fix<T = unknown>(params?: CepParamsMap["automations.fix"]): Promise<T>;
        /** One automation: its summary, its file as text and as JSON, and its triggers' state */
        get<T = unknown>(params: CepParamsMap["automations.get"]): Promise<T>;
        /** The automations of the current project, with their state and last run */
        list<T = unknown>(params?: CepParamsMap["automations.list"]): Promise<T>;
        /** Everything a step can run here: installed tools and CEP methods with their input and output schemas; plus step kinds, triggers and operators */
        nodes<T = unknown>(params?: CepParamsMap["automations.nodes"]): Promise<T>;
        /** Starts a new run that reuses the outputs before one step of an earlier run and runs from that step */
        rerun_from<T = unknown>(params: CepParamsMap["automations.rerun_from"]): Promise<T>;
        /** Starts a run of an automation (a task): by hand, as a test with sample data, or without side effects */
        run<T = unknown>(params?: CepParamsMap["automations.run"]): Promise<T>;
        /** One run with its trigger data and every step's record: input, output, attempts, tokens */
        run_get<T = unknown>(params: CepParamsMap["automations.run_get"]): Promise<T>;
        /** Runs of one automation or of all automations, newest first, page by page */
        runs<T = unknown>(params?: CepParamsMap["automations.runs"]): Promise<T>;
        /** Saves a new automation, or replaces one; the owner confirms the permissions it needs */
        save<T = unknown>(params?: CepParamsMap["automations.save"]): Promise<T>;
        /** The JSON Schema of the automation file, for editors, applications and models */
        schema<T = unknown>(params?: CepParamsMap["automations.schema"]): Promise<T>;
        /** Checks an automation without saving it: problems with their place, the permissions it needs, the automation with defaults */
        validate<T = unknown>(params?: CepParamsMap["automations.validate"]): Promise<T>;
    };
    chat: {
        /** Stops a running chat stream */
        cancel<T = unknown>(params: CepParamsMap["chat.cancel"]): Promise<T>;
        /** Attaches, updates or detaches a chat's tools */
        set_tools<T = unknown>(params: CepParamsMap["chat.set_tools"]): Promise<T>;
        /** Ends the model's reasoning; the same stream continues with the answer */
        skip_reasoning<T = unknown>(params: CepParamsMap["chat.skip_reasoning"]): Promise<T>;
        /** How a chat's context is used by its tools, for a model */
        telemetry<T = unknown>(params?: CepParamsMap["chat.telemetry"]): Promise<T>;
        /** The tools attached to a chat, with their turns left */
        tools<T = unknown>(params: CepParamsMap["chat.tools"]): Promise<T>;
    };
    config: {
        /** The saved settings: one section, or all of them */
        get<T = unknown>(params?: CepParamsMap["config.get"]): Promise<T>;
        /** Changes the given fields of one settings section; answers with the section as saved */
        set<T = unknown>(params: CepParamsMap["config.set"]): Promise<T>;
    };
    context: {
        /** The idle-time scheduler's queue, counts and recent results */
        jobs<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** The plan and tool choices a chat request would get, without generating (loads the model for its tokenizer) */
        preview<T = unknown>(params: CepParamsMap["context.preview"]): Promise<T>;
        /** One of a chat's last 20 context reports (kept in memory) */
        report<T = unknown>(params: CepParamsMap["context.report"]): Promise<T>;
        /** Ids of a chat's kept context reports, newest last */
        reports<T = unknown>(params: CepParamsMap["context.reports"]): Promise<T>;
    };
    embeddings: {
        /** The vectors kept for one event of a session: model, dimensions, chunk, source and text hash of each, newest per chunk and model */
        get<T = unknown>(params: CepParamsMap["embeddings.get"]): Promise<T>;
        /** Keeps a document's text in a session for search (source document): a new `ref` is added, the same `ref` with other text replaces it; the queue embeds it by sections */
        put_document<T = unknown>(params: CepParamsMap["embeddings.put_document"]): Promise<T>;
        /** The background queue reads these sessions again and embeds every text without a vector of its source's current model (after a model or settings change, nothing is needed: the queue notices) */
        reindex<T = unknown>(params?: CepParamsMap["embeddings.reindex"]): Promise<T>;
        /** Takes a document out of search: a `document.retracted` event; the log keeps its text */
        retract_document<T = unknown>(params: CepParamsMap["embeddings.retract_document"]): Promise<T>;
        /** Sessions, notes, project facts and documents most alike a text, by meaning, best first; only what the caller may open */
        search<T = unknown>(params: CepParamsMap["embeddings.search"]): Promise<T>;
        /** The embedding settings in use, the model of each source, the background queue's counters, and with `session_id` that session's coverage per source */
        status<T = unknown>(params?: CepParamsMap["embeddings.status"]): Promise<T>;
    };
    fs: {
        /** Opens the host folder picker and returns the chosen folder; the workspace stays as it is */
        choose_folder<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Copies a file or directory between authorized paths */
        copy<T = unknown>(params: CepParamsMap["fs.copy"]): Promise<T>;
        /** Deletes a file or directory; a link is removed itself, never its target */
        delete<T = unknown>(params: CepParamsMap["fs.delete"]): Promise<T>;
        /** Lists directory entries, optionally recursively */
        list<T = unknown>(params?: CepParamsMap["fs.list"]): Promise<T>;
        /** Creates a directory and missing parents */
        mkdir<T = unknown>(params: CepParamsMap["fs.mkdir"]): Promise<T>;
        /** Opens the host folder picker and selects the workspace */
        pick_folder<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Reads a UTF-8 file, or returns base64 for binary data */
        read<T = unknown>(params: CepParamsMap["fs.read"]): Promise<T>;
        /** Moves a file or directory between authorized paths; a link is moved itself */
        rename<T = unknown>(params: CepParamsMap["fs.rename"]): Promise<T>;
        /** Writes exactly one of text or data_base64 to a file */
        write<T = unknown>(params: CepParamsMap["fs.write"]): Promise<T>;
    };
    kv: {
        /** Forgets every session's saved KV */
        clear<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Forgets one session's saved KV */
        delete<T = unknown>(params: CepParamsMap["kv.delete"]): Promise<T>;
        /** Where saved KV caches are kept, the disk they use, and the caller's sessions that have one (most recently used first) */
        status<T = unknown>(params?: Record<string, never>): Promise<T>;
    };
    models: {
        /** Unloads the selected model if active and removes its installed package */
        delete<T = unknown>(params: CepParamsMap["models.delete"]): Promise<T>;
        /** Deletes what a stopped models.download left (its `.part` and finished files), so the next download starts over; an installed model is never touched */
        discard<T = unknown>(params: CepParamsMap["models.discard"]): Promise<T>;
        /** Downloads and registers a model (catalog id, or Hugging Face owner/name[:QUANT]) as `cluaiz pull` does; the `:QUANT` variant, else the first */
        download<T = unknown>(params: CepParamsMap["models.download"]): Promise<T>;
        /** Where each embedding model would run beside the chat model (GPU, CPU or no room) on today's free memory, and the one to recommend */
        embedding_room<T = unknown>(params?: CepParamsMap["models.embedding_room"]): Promise<T>;
        /** Raw GGUF metadata and tensor table of an installed model */
        inspect<T = unknown>(params: CepParamsMap["models.inspect"]): Promise<T>;
        /** Installed registry entries, optionally filtered by category */
        list<T = unknown>(params?: CepParamsMap["models.list"]): Promise<T>;
        /** Loads an installed GGUF model using the existing Engine host. A task: its progress is the share of the weights read, its events the load's steps (started with the plan, a llama.cpp fallback, context, warmup, a retry in a smaller placement, at most 3 loads) */
        load<T = unknown>(params: CepParamsMap["models.load"]): Promise<T>;
        /** This machine's chat-model loads, refusals, failures and unloads, oldest first: placement, VRAM planned and taken, attempts, time (the newest 500 are kept) */
        load_history<T = unknown>(params?: CepParamsMap["models.load_history"]): Promise<T>;
        /** Unloads a loaded model now (`model`), or every loaded model (`all: true`): the chat model as `keep_alive: 0` does, an embedding, speech or ONNX model when no request is using it (`busy` otherwise). A model that is not loaded is no error */
        unload<T = unknown>(params?: CepParamsMap["models.unload"]): Promise<T>;
    };
    notes: {
        /** A proposed note becomes confirmed. A proposed change does its work: it replaces the note it names, or forgets it; in a project, it rewrites or deletes the fact it names. A workspace note of a project becomes a fact of its `.agents/memory/` */
        confirm<T = unknown>(params: CepParamsMap["notes.confirm"]): Promise<T>;
        /** A note written by the user, confirmed at once. It replaces only the note named in `replaces`; `similar` lists notes that may be about the same thing */
        create<T = unknown>(params: CepParamsMap["notes.create"]): Promise<T>;
        /** Forgets a note: it leaves the notes (kept out of sight for `notes_history_days`, when set). A proposal is turned down */
        invalidate<T = unknown>(params: CepParamsMap["notes.invalidate"]): Promise<T>;
        /** The caller's notes and those of chats it may open, newest last */
        list<T = unknown>(params?: CepParamsMap["notes.list"]): Promise<T>;
        /** A confirmed workspace note, saved before notes of a project became its `.agents/memory/` facts, becomes one now */
        move<T = unknown>(params: CepParamsMap["notes.move"]): Promise<T>;
        /** Pins or unpins a note; pinned notes go into the system prompt of new chats */
        pin<T = unknown>(params: CepParamsMap["notes.pin"]): Promise<T>;
    };
    orgs: {
        /** Adds a user to an organisation, or changes their role (admins) */
        add_member<T = unknown>(params: CepParamsMap["orgs.add_member"]): Promise<T>;
        /** Makes an organisation; the caller is its owner and admin */
        create<T = unknown>(params: CepParamsMap["orgs.create"]): Promise<T>;
        /** Marks an organisation for deletion after its `delete_after_days` setting (default 30) (admins); nothing is removed now, users and their other organisations stay */
        delete<T = unknown>(params: CepParamsMap["orgs.delete"]): Promise<T>;
        /** One organisation the caller belongs to, with its rules (AGENTS.md) */
        get<T = unknown>(params: CepParamsMap["orgs.get"]): Promise<T>;
        /** Organisations the caller belongs to */
        list<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Takes a user out of an organisation (admins); their sessions stay theirs */
        remove_member<T = unknown>(params: CepParamsMap["orgs.remove_member"]): Promise<T>;
        /** Changes an organisation's name or rules (admins) */
        update<T = unknown>(params: CepParamsMap["orgs.update"]): Promise<T>;
    };
    projects: {
        /** Creates a project with its own folder in the workspace */
        create<T = unknown>(params: CepParamsMap["projects.create"]): Promise<T>;
        /** One project by id */
        get<T = unknown>(params: CepParamsMap["projects.get"]): Promise<T>;
        /** The caller's groups of the Work page */
        groups<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** A folder as a project: the project that already has it, else a new linked project */
        link<T = unknown>(params: CepParamsMap["projects.link"]): Promise<T>;
        /** The caller's projects and those of its organisations, newest change first */
        list<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Records that a project was opened (the IDE's recent folders) and returns it */
        open<T = unknown>(params: CepParamsMap["projects.open"]): Promise<T>;
        /** Saves the caller's groups of the Work page (the whole list) */
        set_groups<T = unknown>(params: CepParamsMap["projects.set_groups"]): Promise<T>;
        /** Takes a project out of the list; no file is deleted (its project.json is renamed) */
        unlink<T = unknown>(params: CepParamsMap["projects.unlink"]): Promise<T>;
        /** Renames a project or changes the app's fields; names the revision it read */
        update<T = unknown>(params: CepParamsMap["projects.update"]): Promise<T>;
    };
    prompts: {
        /** One prompt and the text in use */
        get<T = unknown>(params: CepParamsMap["prompts.get"]): Promise<T>;
        /** The texts a prompt had before, newest first (the last 20) */
        history<T = unknown>(params: CepParamsMap["prompts.history"]): Promise<T>;
        /** Every prompt the Engine sends to a model: id, description, variables, the text in use, and whether it is the user's text */
        list<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Goes back to the default text; the user's text is kept in the history */
        reset<T = unknown>(params: CepParamsMap["prompts.reset"]): Promise<T>;
        /** Replaces a prompt's text for every later request; the text it replaces is kept in its history */
        set<T = unknown>(params: CepParamsMap["prompts.set"]): Promise<T>;
    };
    providers: {
        /** Removes a provider, with its key if it was kept in the file */
        delete<T = unknown>(params: CepParamsMap["providers.delete"]): Promise<T>;
        /** The model providers and their listed models; keys are never returned */
        list<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** The models a provider offers (its GET /models), with the context size it reports */
        models<T = unknown>(params: CepParamsMap["providers.models"]): Promise<T>;
        /** Adds a provider, or changes its URL, key source and listed models */
        set<T = unknown>(params: CepParamsMap["providers.set"]): Promise<T>;
        /** Sends one short request of the model's kind: the URL, the key and the model work */
        test<T = unknown>(params: CepParamsMap["providers.test"]): Promise<T>;
    };
    rpc: {
        /** The OpenRPC description of the methods you may call */
        discover<T = unknown>(params?: CepParamsMap["rpc.discover"]): Promise<T>;
    };
    security: {
        /** Access log lines (time, key or unknown, client address, user agent, route, result), newest first, with filters; never a key or a body */
        access<T = unknown>(params?: CepParamsMap["security.access"]): Promise<T>;
        /** Security alerts (rate_limited, bad_key_burst, new_ip, expires_soon), newest first; each is also the event security.alert_raised */
        alerts<T = unknown>(params?: CepParamsMap["security.alerts"]): Promise<T>;
        /** Marks security alerts read (all when `ids` is empty) */
        alerts_read<T = unknown>(params?: CepParamsMap["security.alerts_read"]): Promise<T>;
        /** Per key and per client address: requests, denials, counts per result and last seen; an address that never signed in with a valid key is known: false */
        summary<T = unknown>(params?: Record<string, never>): Promise<T>;
    };
    sessions: {
        /** Makes a new session with an id from the Engine (`s_<date>_<time>_<4 random>`); clients never make session ids */
        create<T = unknown>(params?: CepParamsMap["sessions.create"]): Promise<T>;
        /** Deletes a session's event log, ledger, saved KV, context reports and Chat Map */
        delete<T = unknown>(params: CepParamsMap["sessions.delete"]): Promise<T>;
        /** A session's event log, oldest first */
        events<T = unknown>(params: CepParamsMap["sessions.events"]): Promise<T>;
        /** A session's events and cards, for an app's own store */
        export<T = unknown>(params: CepParamsMap["sessions.export"]): Promise<T>;
        /** The files the user sent in the chats the caller may open, newest first, in pages: names and places, not their content */
        files<T = unknown>(params?: CepParamsMap["sessions.files"]): Promise<T>;
        /** Bytes stored for a session, by reference */
        get_blob<T = unknown>(params: CepParamsMap["sessions.get_blob"]): Promise<T>;
        /** Tools the user allowed for this session, with minutes left */
        grants<T = unknown>(params: CepParamsMap["sessions.grants"]): Promise<T>;
        /** A session's header: title, project, times, last seq and the app's own fields */
        header<T = unknown>(params: CepParamsMap["sessions.header"]): Promise<T>;
        /** Gives back a session an app keeps itself (storage external), held in RAM only; allowed tools are not taken over */
        import<T = unknown>(params: CepParamsMap["sessions.import"]): Promise<T>;
        /** A session's cards (one per visible message, no text), episodes, tasks and graph */
        index<T = unknown>(params: CepParamsMap["sessions.index"]): Promise<T>;
        /** The exact message behind a reference (m:<position>) */
        item<T = unknown>(params: CepParamsMap["sessions.item"]): Promise<T>;
        /** Stored sessions (their headers), most recently updated first */
        list<T = unknown>(params?: CepParamsMap["sessions.list"]): Promise<T>;
        /** The app's messages of a session (newest version of each), oldest first; pages count from the end */
        messages<T = unknown>(params: CepParamsMap["sessions.messages"]): Promise<T>;
        /** A page of a session's events from the end, oldest first within the page */
        page<T = unknown>(params: CepParamsMap["sessions.page"]): Promise<T>;
        /** Stores bytes for a session (an attachment) by content; the same bytes are stored once */
        put_blob<T = unknown>(params: CepParamsMap["sessions.put_blob"]): Promise<T>;
        /** Saves the app's messages of a session: new and changed ones become new events; nothing is rewritten */
        put_messages<T = unknown>(params: CepParamsMap["sessions.put_messages"]): Promise<T>;
        /** Asks again for this session's tools (or one tool) */
        revoke_grants<T = unknown>(params: CepParamsMap["sessions.revoke_grants"]): Promise<T>;
        /** Messages of a session that fit a query, or text from the other sessions */
        search<T = unknown>(params: CepParamsMap["sessions.search"]): Promise<T>;
        /** Creates or changes a session's header (title, project, the app's own fields) */
        set_header<T = unknown>(params: CepParamsMap["sessions.set_header"]): Promise<T>;
    };
    storage: {
        /** Removes cached temporary media */
        clean<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Copies sessions, and on a whole-store copy also notes, agents, projects, users and the other records, from one store to another and checks each copy, as a task (pull from a replica on a new machine) */
        copy<T = unknown>(params: CepParamsMap["storage.copy"]): Promise<T>;
        /** Session stores and storage rules, secrets masked */
        session_config<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Sets which stores keep sessions: the Engine default, one project's sessions or one session */
        set_rule<T = unknown>(params: CepParamsMap["storage.set_rule"]): Promise<T>;
        /** Adds or changes a named session store; it is connected once before it is saved */
        set_store<T = unknown>(params: CepParamsMap["storage.set_store"]): Promise<T>;
        /** Temporary media storage usage */
        status<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Copies sessions and supported records, checks each session history, then makes the destination the default primary, as a task */
        switch_primary<T = unknown>(params: CepParamsMap["storage.switch_primary"]): Promise<T>;
        /** Sends what waits for replicas and shared event and record outboxes now, as a task */
        sync_now<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Where each replica stands and what waits in each shared event and record outbox */
        sync_status<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Connects to a named store and does one read */
        test_store<T = unknown>(params: CepParamsMap["storage.test_store"]): Promise<T>;
        /** Removes a named session store from the settings (its data stays where it is) */
        unset_store<T = unknown>(params: CepParamsMap["storage.unset_store"]): Promise<T>;
        /** Disk space and Engine storage use by kind; counts in the background and never waits */
        usage<T = unknown>(params?: CepParamsMap["storage.usage"]): Promise<T>;
    };
    system: {
        /** The newest lines of the CEP audit log, newest first */
        audit<T = unknown>(params?: CepParamsMap["system.audit"]): Promise<T>;
        /** One zip of the home's memory (sessions with their vectors, notes, users, organisations, activity) and config, with a backup.json manifest, in `ops.backup_dir`. Sessions kept in a database or object store are backed up with that store's own tools; the manifest names them. Restore with `cluaiz restore <file>` while the server is stopped */
        backup<T = unknown>(params?: CepParamsMap["system.backup"]): Promise<T>;
        /** Recent Engine events (model loads and unloads, downloads, tasks, approvals, tool installs) after a cursor, with an optional long-poll wait */
        events<T = unknown>(params?: CepParamsMap["system.events"]): Promise<T>;
        /** Runs a program on the host and returns its output; the owner approves each call */
        exec<T = unknown>(params?: CepParamsMap["system.exec"]): Promise<T>;
        /** Engine name and version, CEP version, hardware, the LAN address, and for the machine's own user the saved records that could not be read since the start */
        info<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Current process, memory, CPU and GPU telemetry */
        live<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Plans an installed model without loading its weights or changing saved settings */
        plan<T = unknown>(params: CepParamsMap["system.plan"]): Promise<T>;
        /** Loaded model execution plan and hardware snapshot */
        ps<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Sends keys to a command the caller started with `system.exec` and `interactive` */
        terminal_input<T = unknown>(params: CepParamsMap["system.terminal_input"]): Promise<T>;
        /** Whether a newer Cluaiz release is published: this Engine's version and the newest release on GitHub. Installs nothing (`cluaiz self update` does) */
        update_check<T = unknown>(params?: Record<string, never>): Promise<T>;
    };
    tasks: {
        /** Cancels a running task */
        cancel<T = unknown>(params: CepParamsMap["tasks.cancel"]): Promise<T>;
        /** A task's status, progress and new events */
        get<T = unknown>(params: CepParamsMap["tasks.get"]): Promise<T>;
        /** Your tasks that have not expired, newest first */
        list<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** A task's final result or error; waits up to wait_ms */
        result<T = unknown>(params: CepParamsMap["tasks.result"]): Promise<T>;
    };
    tokens: {
        /** Makes a new named API key (at most `auth.max_api_keys`, default 5) with an optional expiry, sources, scopes, groups and limits; the key is in this reply */
        create<T = unknown>(params?: CepParamsMap["tokens.create"]): Promise<T>;
        /** The API keys (name, user, hint, created, expiry, last use, sources, scopes, groups, limits with remaining requests and reset time); never a key itself */
        list<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Removes an API key (by position, name, key or hint) without changing whether authentication is required */
        revoke<T = unknown>(params?: CepParamsMap["tokens.revoke"]): Promise<T>;
        /** Replaces a key with a new one under the same name and rules; the old key stops working at once. The new key is in this reply */
        rotate<T = unknown>(params?: CepParamsMap["tokens.rotate"]): Promise<T>;
        /** The full key of a key stored plain (`auth.key_storage` = plain); a hashed key cannot be shown. Audited */
        show<T = unknown>(params?: CepParamsMap["tokens.show"]): Promise<T>;
    };
    tools: {
        /** Actual cache entries and byte counts for installed tools */
        cache<T = unknown>(params: CepParamsMap["tools.cache"]): Promise<T>;
        /** Execute an installed tool using the existing ToolsEngine */
        call<T = unknown>(params: CepParamsMap["tools.call"]): Promise<T>;
        /** Remove cached files without uninstalling tools */
        clear_cache<T = unknown>(params: CepParamsMap["tools.clear_cache"]): Promise<T>;
        /** Dry-run the existing installed-tool matcher */
        discover<T = unknown>(params: CepParamsMap["tools.discover"]): Promise<T>;
        /** Files inside a tool package, with cache counts */
        files<T = unknown>(params: CepParamsMap["tools.files"]): Promise<T>;
        /** Read installed tool settings, and the values (such as API keys) it asks the user for, without their values */
        get_settings<T = unknown>(params: CepParamsMap["tools.get_settings"]): Promise<T>;
        /** Install a registry tool and the tools it depends on; what the user's mode leaves open is asked through approvals; task result reports the actual outcome */
        install<T = unknown>(params: CepParamsMap["tools.install"]): Promise<T>;
        /** Installed tools with settings and known function schemas */
        list<T = unknown>(params?: CepParamsMap["tools.list"]): Promise<T>;
        /** Ask the local file editor to open a tool file (owner only) */
        open_file<T = unknown>(params: CepParamsMap["tools.open_file"]): Promise<T>;
        /** Read a UTF-8 file inside an installed tool package */
        read_file<T = unknown>(params: CepParamsMap["tools.read_file"]): Promise<T>;
        /** Validate and save a tool settings patch */
        set_settings<T = unknown>(params: CepParamsMap["tools.set_settings"]): Promise<T>;
        /** Remove an installed tool and update its registry */
        uninstall<T = unknown>(params: CepParamsMap["tools.uninstall"]): Promise<T>;
        /** Write SKILL.md or package.json in an installed tool package (owner only) */
        write_file<T = unknown>(params: CepParamsMap["tools.write_file"]): Promise<T>;
    };
    usage: {
        /** Model use in a range of days: requests, input and output tokens and time per user and model, from the activity lines; as JSON rows or CSV. The owner sees every user; another user only their own rows */
        get<T = unknown>(params: CepParamsMap["usage.get"]): Promise<T>;
    };
    users: {
        /** Every user this Engine knows */
        list<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** The calling user and the organisations they belong to */
        me<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** Switches the organisation the caller works in (profile switch); new sessions go there */
        switch<T = unknown>(params?: CepParamsMap["users.switch"]): Promise<T>;
    };
    voice: {
        /** Change how the open call talks */
        change<T = unknown>(params: CepParamsMap["voice.change"]): Promise<T>;
        /** End the call */
        end<T = unknown>(params: CepParamsMap["voice.end"]): Promise<T>;
        /** Wait for what happens in the call: text, state and speech to play */
        events<T = unknown>(params: CepParamsMap["voice.events"]): Promise<T>;
        /** Send the next packet of microphone audio */
        input<T = unknown>(params: CepParamsMap["voice.input"]): Promise<T>;
        /** Stop the current turn and listen again */
        interrupt<T = unknown>(params: CepParamsMap["voice.interrupt"]): Promise<T>;
        /** Stop the microphone and the current turn */
        pause<T = unknown>(params: CepParamsMap["voice.pause"]): Promise<T>;
        /** Report how much of a chunk was heard */
        played<T = unknown>(params: CepParamsMap["voice.played"]): Promise<T>;
        /** Listen again after a pause */
        resume<T = unknown>(params: CepParamsMap["voice.resume"]): Promise<T>;
        /** Start a push-to-talk call on a chat, with installed speech models */
        start<T = unknown>(params: CepParamsMap["voice.start"]): Promise<T>;
    };
    web: {
        /** Save an API key for a project; the Engine sends it only to its origin, with its methods, after an approval */
        connect<T = unknown>(params: CepParamsMap["web.connect"]): Promise<T>;
        /** The names of a project's saved API keys, never the keys */
        connections<T = unknown>(params?: CepParamsMap["web.connections"]): Promise<T>;
        /** Find the pages of a website, a bounded number per call, with title, text and signals; no plugin is needed */
        crawl<T = unknown>(params: CepParamsMap["web.crawl"]): Promise<T>;
        /** Remove a project's saved API key */
        disconnect<T = unknown>(params: CepParamsMap["web.disconnect"]): Promise<T>;
        /** Read one web page as Markdown or text to keep a copy, or learn that it did not change; no plugin is needed */
        read<T = unknown>(params: CepParamsMap["web.read"]): Promise<T>;
        /** Call an external API; a write, and any call with a saved key, asks the user first. No plugin is needed */
        request<T = unknown>(params: CepParamsMap["web.request"]): Promise<T>;
    };
    work: {
        /** Stop a background job; `stop_confirmed` tells when its model has stopped */
        cancel<T = unknown>(params: CepParamsMap["work.cancel"]): Promise<T>;
        /** The background jobs of a chat, newest first: running ones with their step, ended ones with their result */
        list<T = unknown>(params: CepParamsMap["work.list"]): Promise<T>;
        /** Give work to an agent of the chat, which does it in the background with the tools of the chat */
        start<T = unknown>(params: CepParamsMap["work.start"]): Promise<T>;
        /** Read a background job: its status, its answer, or the reason it failed */
        status<T = unknown>(params: CepParamsMap["work.status"]): Promise<T>;
    };
    workspace: {
        /** Deletes a fact of the project's memory (`.agents/memory/<name>.md`) the user wants gone */
        forget<T = unknown>(params: CepParamsMap["workspace.forget"]): Promise<T>;
        /** Returns the current workspace directory; for a caller whose roots hold them, also the Cluaiz home (its CLUAIZ.md is read in every chat) and the default workspace (the agent files used with no project, in its `.agents/`) */
        get<T = unknown>(params?: Record<string, never>): Promise<T>;
        /** A project's agent files: AGENTS.md instructions, rules with their trigger, skills and memory facts, with name and description, and its sources (saved websites and external APIs) */
        index<T = unknown>(params?: CepParamsMap["workspace.index"]): Promise<T>;
        /** The text of one rule, skill, memory fact, instruction file, saved web page or external API of a project, without its front matter */
        item<T = unknown>(params: CepParamsMap["workspace.item"]): Promise<T>;
        /** A project's memory facts (`.agents/memory/`), live and replaced, with their text */
        memory<T = unknown>(params?: CepParamsMap["workspace.memory"]): Promise<T>;
        /** Saves a fact the user confirmed in the project's memory (`.agents/memory/<name>.md`). With `replaces`, that fact's file gets the new text; without, nothing is replaced and `similar` lists facts that may be about the same thing */
        remember<T = unknown>(params: CepParamsMap["workspace.remember"]): Promise<T>;
        /** Changes the workspace to an existing directory */
        set<T = unknown>(params: CepParamsMap["workspace.set"]): Promise<T>;
    };
}

export function bindCepGroups(call: CepCaller): CepGroupsClient {
    return {
        activity: {
            day: <T = unknown>(params?: unknown) => call<T>("activity.day", (params ?? {}) as never),
            month: <T = unknown>(params?: unknown) => call<T>("activity.month", (params ?? {}) as never),
            overview: <T = unknown>(params?: unknown) => call<T>("activity.overview", (params ?? {}) as never),
            rebuild: <T = unknown>(params?: unknown) => call<T>("activity.rebuild", (params ?? {}) as never),
        },
        agents: {
            delete: <T = unknown>(params?: unknown) => call<T>("agents.delete", (params ?? {}) as never),
            get: <T = unknown>(params?: unknown) => call<T>("agents.get", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("agents.list", (params ?? {}) as never),
            run: <T = unknown>(params?: unknown) => call<T>("agents.run", (params ?? {}) as never),
            set: <T = unknown>(params?: unknown) => call<T>("agents.set", (params ?? {}) as never),
        },
        approvals: {
            approve: <T = unknown>(params?: unknown) => call<T>("approvals.approve", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("approvals.list", (params ?? {}) as never),
            reject: <T = unknown>(params?: unknown) => call<T>("approvals.reject", (params ?? {}) as never),
        },
        artifacts: {
            delete: <T = unknown>(params?: unknown) => call<T>("artifacts.delete", (params ?? {}) as never),
            get: <T = unknown>(params?: unknown) => call<T>("artifacts.get", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("artifacts.list", (params ?? {}) as never),
            restore: <T = unknown>(params?: unknown) => call<T>("artifacts.restore", (params ?? {}) as never),
            save: <T = unknown>(params?: unknown) => call<T>("artifacts.save", (params ?? {}) as never),
            separate: <T = unknown>(params?: unknown) => call<T>("artifacts.separate", (params ?? {}) as never),
            update: <T = unknown>(params?: unknown) => call<T>("artifacts.update", (params ?? {}) as never),
        },
        audio: {
            languages: <T = unknown>(params?: unknown) => call<T>("audio.languages", (params ?? {}) as never),
            run: <T = unknown>(params?: unknown) => call<T>("audio.run", (params ?? {}) as never),
            voices: <T = unknown>(params?: unknown) => call<T>("audio.voices", (params ?? {}) as never),
        },
        automations: {
            delete: <T = unknown>(params?: unknown) => call<T>("automations.delete", (params ?? {}) as never),
            disable: <T = unknown>(params?: unknown) => call<T>("automations.disable", (params ?? {}) as never),
            draft: <T = unknown>(params?: unknown) => call<T>("automations.draft", (params ?? {}) as never),
            enable: <T = unknown>(params?: unknown) => call<T>("automations.enable", (params ?? {}) as never),
            explain: <T = unknown>(params?: unknown) => call<T>("automations.explain", (params ?? {}) as never),
            fix: <T = unknown>(params?: unknown) => call<T>("automations.fix", (params ?? {}) as never),
            get: <T = unknown>(params?: unknown) => call<T>("automations.get", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("automations.list", (params ?? {}) as never),
            nodes: <T = unknown>(params?: unknown) => call<T>("automations.nodes", (params ?? {}) as never),
            rerun_from: <T = unknown>(params?: unknown) => call<T>("automations.rerun_from", (params ?? {}) as never),
            run: <T = unknown>(params?: unknown) => call<T>("automations.run", (params ?? {}) as never),
            run_get: <T = unknown>(params?: unknown) => call<T>("automations.run_get", (params ?? {}) as never),
            runs: <T = unknown>(params?: unknown) => call<T>("automations.runs", (params ?? {}) as never),
            save: <T = unknown>(params?: unknown) => call<T>("automations.save", (params ?? {}) as never),
            schema: <T = unknown>(params?: unknown) => call<T>("automations.schema", (params ?? {}) as never),
            validate: <T = unknown>(params?: unknown) => call<T>("automations.validate", (params ?? {}) as never),
        },
        chat: {
            cancel: <T = unknown>(params?: unknown) => call<T>("chat.cancel", (params ?? {}) as never),
            set_tools: <T = unknown>(params?: unknown) => call<T>("chat.set_tools", (params ?? {}) as never),
            skip_reasoning: <T = unknown>(params?: unknown) => call<T>("chat.skip_reasoning", (params ?? {}) as never),
            telemetry: <T = unknown>(params?: unknown) => call<T>("chat.telemetry", (params ?? {}) as never),
            tools: <T = unknown>(params?: unknown) => call<T>("chat.tools", (params ?? {}) as never),
        },
        config: {
            get: <T = unknown>(params?: unknown) => call<T>("config.get", (params ?? {}) as never),
            set: <T = unknown>(params?: unknown) => call<T>("config.set", (params ?? {}) as never),
        },
        context: {
            jobs: <T = unknown>(params?: unknown) => call<T>("context.jobs", (params ?? {}) as never),
            preview: <T = unknown>(params?: unknown) => call<T>("context.preview", (params ?? {}) as never),
            report: <T = unknown>(params?: unknown) => call<T>("context.report", (params ?? {}) as never),
            reports: <T = unknown>(params?: unknown) => call<T>("context.reports", (params ?? {}) as never),
        },
        embeddings: {
            get: <T = unknown>(params?: unknown) => call<T>("embeddings.get", (params ?? {}) as never),
            put_document: <T = unknown>(params?: unknown) => call<T>("embeddings.put_document", (params ?? {}) as never),
            reindex: <T = unknown>(params?: unknown) => call<T>("embeddings.reindex", (params ?? {}) as never),
            retract_document: <T = unknown>(params?: unknown) => call<T>("embeddings.retract_document", (params ?? {}) as never),
            search: <T = unknown>(params?: unknown) => call<T>("embeddings.search", (params ?? {}) as never),
            status: <T = unknown>(params?: unknown) => call<T>("embeddings.status", (params ?? {}) as never),
        },
        fs: {
            choose_folder: <T = unknown>(params?: unknown) => call<T>("fs.choose_folder", (params ?? {}) as never),
            copy: <T = unknown>(params?: unknown) => call<T>("fs.copy", (params ?? {}) as never),
            delete: <T = unknown>(params?: unknown) => call<T>("fs.delete", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("fs.list", (params ?? {}) as never),
            mkdir: <T = unknown>(params?: unknown) => call<T>("fs.mkdir", (params ?? {}) as never),
            pick_folder: <T = unknown>(params?: unknown) => call<T>("fs.pick_folder", (params ?? {}) as never),
            read: <T = unknown>(params?: unknown) => call<T>("fs.read", (params ?? {}) as never),
            rename: <T = unknown>(params?: unknown) => call<T>("fs.rename", (params ?? {}) as never),
            write: <T = unknown>(params?: unknown) => call<T>("fs.write", (params ?? {}) as never),
        },
        kv: {
            clear: <T = unknown>(params?: unknown) => call<T>("kv.clear", (params ?? {}) as never),
            delete: <T = unknown>(params?: unknown) => call<T>("kv.delete", (params ?? {}) as never),
            status: <T = unknown>(params?: unknown) => call<T>("kv.status", (params ?? {}) as never),
        },
        models: {
            delete: <T = unknown>(params?: unknown) => call<T>("models.delete", (params ?? {}) as never),
            discard: <T = unknown>(params?: unknown) => call<T>("models.discard", (params ?? {}) as never),
            download: <T = unknown>(params?: unknown) => call<T>("models.download", (params ?? {}) as never),
            embedding_room: <T = unknown>(params?: unknown) => call<T>("models.embedding_room", (params ?? {}) as never),
            inspect: <T = unknown>(params?: unknown) => call<T>("models.inspect", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("models.list", (params ?? {}) as never),
            load: <T = unknown>(params?: unknown) => call<T>("models.load", (params ?? {}) as never),
            load_history: <T = unknown>(params?: unknown) => call<T>("models.load_history", (params ?? {}) as never),
            unload: <T = unknown>(params?: unknown) => call<T>("models.unload", (params ?? {}) as never),
        },
        notes: {
            confirm: <T = unknown>(params?: unknown) => call<T>("notes.confirm", (params ?? {}) as never),
            create: <T = unknown>(params?: unknown) => call<T>("notes.create", (params ?? {}) as never),
            invalidate: <T = unknown>(params?: unknown) => call<T>("notes.invalidate", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("notes.list", (params ?? {}) as never),
            move: <T = unknown>(params?: unknown) => call<T>("notes.move", (params ?? {}) as never),
            pin: <T = unknown>(params?: unknown) => call<T>("notes.pin", (params ?? {}) as never),
        },
        orgs: {
            add_member: <T = unknown>(params?: unknown) => call<T>("orgs.add_member", (params ?? {}) as never),
            create: <T = unknown>(params?: unknown) => call<T>("orgs.create", (params ?? {}) as never),
            delete: <T = unknown>(params?: unknown) => call<T>("orgs.delete", (params ?? {}) as never),
            get: <T = unknown>(params?: unknown) => call<T>("orgs.get", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("orgs.list", (params ?? {}) as never),
            remove_member: <T = unknown>(params?: unknown) => call<T>("orgs.remove_member", (params ?? {}) as never),
            update: <T = unknown>(params?: unknown) => call<T>("orgs.update", (params ?? {}) as never),
        },
        projects: {
            create: <T = unknown>(params?: unknown) => call<T>("projects.create", (params ?? {}) as never),
            get: <T = unknown>(params?: unknown) => call<T>("projects.get", (params ?? {}) as never),
            groups: <T = unknown>(params?: unknown) => call<T>("projects.groups", (params ?? {}) as never),
            link: <T = unknown>(params?: unknown) => call<T>("projects.link", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("projects.list", (params ?? {}) as never),
            open: <T = unknown>(params?: unknown) => call<T>("projects.open", (params ?? {}) as never),
            set_groups: <T = unknown>(params?: unknown) => call<T>("projects.set_groups", (params ?? {}) as never),
            unlink: <T = unknown>(params?: unknown) => call<T>("projects.unlink", (params ?? {}) as never),
            update: <T = unknown>(params?: unknown) => call<T>("projects.update", (params ?? {}) as never),
        },
        prompts: {
            get: <T = unknown>(params?: unknown) => call<T>("prompts.get", (params ?? {}) as never),
            history: <T = unknown>(params?: unknown) => call<T>("prompts.history", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("prompts.list", (params ?? {}) as never),
            reset: <T = unknown>(params?: unknown) => call<T>("prompts.reset", (params ?? {}) as never),
            set: <T = unknown>(params?: unknown) => call<T>("prompts.set", (params ?? {}) as never),
        },
        providers: {
            delete: <T = unknown>(params?: unknown) => call<T>("providers.delete", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("providers.list", (params ?? {}) as never),
            models: <T = unknown>(params?: unknown) => call<T>("providers.models", (params ?? {}) as never),
            set: <T = unknown>(params?: unknown) => call<T>("providers.set", (params ?? {}) as never),
            test: <T = unknown>(params?: unknown) => call<T>("providers.test", (params ?? {}) as never),
        },
        rpc: {
            discover: <T = unknown>(params?: unknown) => call<T>("rpc.discover", (params ?? {}) as never),
        },
        security: {
            access: <T = unknown>(params?: unknown) => call<T>("security.access", (params ?? {}) as never),
            alerts: <T = unknown>(params?: unknown) => call<T>("security.alerts", (params ?? {}) as never),
            alerts_read: <T = unknown>(params?: unknown) => call<T>("security.alerts_read", (params ?? {}) as never),
            summary: <T = unknown>(params?: unknown) => call<T>("security.summary", (params ?? {}) as never),
        },
        sessions: {
            create: <T = unknown>(params?: unknown) => call<T>("sessions.create", (params ?? {}) as never),
            delete: <T = unknown>(params?: unknown) => call<T>("sessions.delete", (params ?? {}) as never),
            events: <T = unknown>(params?: unknown) => call<T>("sessions.events", (params ?? {}) as never),
            export: <T = unknown>(params?: unknown) => call<T>("sessions.export", (params ?? {}) as never),
            files: <T = unknown>(params?: unknown) => call<T>("sessions.files", (params ?? {}) as never),
            get_blob: <T = unknown>(params?: unknown) => call<T>("sessions.get_blob", (params ?? {}) as never),
            grants: <T = unknown>(params?: unknown) => call<T>("sessions.grants", (params ?? {}) as never),
            header: <T = unknown>(params?: unknown) => call<T>("sessions.header", (params ?? {}) as never),
            import: <T = unknown>(params?: unknown) => call<T>("sessions.import", (params ?? {}) as never),
            index: <T = unknown>(params?: unknown) => call<T>("sessions.index", (params ?? {}) as never),
            item: <T = unknown>(params?: unknown) => call<T>("sessions.item", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("sessions.list", (params ?? {}) as never),
            messages: <T = unknown>(params?: unknown) => call<T>("sessions.messages", (params ?? {}) as never),
            page: <T = unknown>(params?: unknown) => call<T>("sessions.page", (params ?? {}) as never),
            put_blob: <T = unknown>(params?: unknown) => call<T>("sessions.put_blob", (params ?? {}) as never),
            put_messages: <T = unknown>(params?: unknown) => call<T>("sessions.put_messages", (params ?? {}) as never),
            revoke_grants: <T = unknown>(params?: unknown) => call<T>("sessions.revoke_grants", (params ?? {}) as never),
            search: <T = unknown>(params?: unknown) => call<T>("sessions.search", (params ?? {}) as never),
            set_header: <T = unknown>(params?: unknown) => call<T>("sessions.set_header", (params ?? {}) as never),
        },
        storage: {
            clean: <T = unknown>(params?: unknown) => call<T>("storage.clean", (params ?? {}) as never),
            copy: <T = unknown>(params?: unknown) => call<T>("storage.copy", (params ?? {}) as never),
            session_config: <T = unknown>(params?: unknown) => call<T>("storage.session_config", (params ?? {}) as never),
            set_rule: <T = unknown>(params?: unknown) => call<T>("storage.set_rule", (params ?? {}) as never),
            set_store: <T = unknown>(params?: unknown) => call<T>("storage.set_store", (params ?? {}) as never),
            status: <T = unknown>(params?: unknown) => call<T>("storage.status", (params ?? {}) as never),
            switch_primary: <T = unknown>(params?: unknown) => call<T>("storage.switch_primary", (params ?? {}) as never),
            sync_now: <T = unknown>(params?: unknown) => call<T>("storage.sync_now", (params ?? {}) as never),
            sync_status: <T = unknown>(params?: unknown) => call<T>("storage.sync_status", (params ?? {}) as never),
            test_store: <T = unknown>(params?: unknown) => call<T>("storage.test_store", (params ?? {}) as never),
            unset_store: <T = unknown>(params?: unknown) => call<T>("storage.unset_store", (params ?? {}) as never),
            usage: <T = unknown>(params?: unknown) => call<T>("storage.usage", (params ?? {}) as never),
        },
        system: {
            audit: <T = unknown>(params?: unknown) => call<T>("system.audit", (params ?? {}) as never),
            backup: <T = unknown>(params?: unknown) => call<T>("system.backup", (params ?? {}) as never),
            events: <T = unknown>(params?: unknown) => call<T>("system.events", (params ?? {}) as never),
            exec: <T = unknown>(params?: unknown) => call<T>("system.exec", (params ?? {}) as never),
            info: <T = unknown>(params?: unknown) => call<T>("system.info", (params ?? {}) as never),
            live: <T = unknown>(params?: unknown) => call<T>("system.live", (params ?? {}) as never),
            plan: <T = unknown>(params?: unknown) => call<T>("system.plan", (params ?? {}) as never),
            ps: <T = unknown>(params?: unknown) => call<T>("system.ps", (params ?? {}) as never),
            terminal_input: <T = unknown>(params?: unknown) => call<T>("system.terminal_input", (params ?? {}) as never),
            update_check: <T = unknown>(params?: unknown) => call<T>("system.update_check", (params ?? {}) as never),
        },
        tasks: {
            cancel: <T = unknown>(params?: unknown) => call<T>("tasks.cancel", (params ?? {}) as never),
            get: <T = unknown>(params?: unknown) => call<T>("tasks.get", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("tasks.list", (params ?? {}) as never),
            result: <T = unknown>(params?: unknown) => call<T>("tasks.result", (params ?? {}) as never),
        },
        tokens: {
            create: <T = unknown>(params?: unknown) => call<T>("tokens.create", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("tokens.list", (params ?? {}) as never),
            revoke: <T = unknown>(params?: unknown) => call<T>("tokens.revoke", (params ?? {}) as never),
            rotate: <T = unknown>(params?: unknown) => call<T>("tokens.rotate", (params ?? {}) as never),
            show: <T = unknown>(params?: unknown) => call<T>("tokens.show", (params ?? {}) as never),
        },
        tools: {
            cache: <T = unknown>(params?: unknown) => call<T>("tools.cache", (params ?? {}) as never),
            call: <T = unknown>(params?: unknown) => call<T>("tools.call", (params ?? {}) as never),
            clear_cache: <T = unknown>(params?: unknown) => call<T>("tools.clear_cache", (params ?? {}) as never),
            discover: <T = unknown>(params?: unknown) => call<T>("tools.discover", (params ?? {}) as never),
            files: <T = unknown>(params?: unknown) => call<T>("tools.files", (params ?? {}) as never),
            get_settings: <T = unknown>(params?: unknown) => call<T>("tools.get_settings", (params ?? {}) as never),
            install: <T = unknown>(params?: unknown) => call<T>("tools.install", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("tools.list", (params ?? {}) as never),
            open_file: <T = unknown>(params?: unknown) => call<T>("tools.open_file", (params ?? {}) as never),
            read_file: <T = unknown>(params?: unknown) => call<T>("tools.read_file", (params ?? {}) as never),
            set_settings: <T = unknown>(params?: unknown) => call<T>("tools.set_settings", (params ?? {}) as never),
            uninstall: <T = unknown>(params?: unknown) => call<T>("tools.uninstall", (params ?? {}) as never),
            write_file: <T = unknown>(params?: unknown) => call<T>("tools.write_file", (params ?? {}) as never),
        },
        usage: {
            get: <T = unknown>(params?: unknown) => call<T>("usage.get", (params ?? {}) as never),
        },
        users: {
            list: <T = unknown>(params?: unknown) => call<T>("users.list", (params ?? {}) as never),
            me: <T = unknown>(params?: unknown) => call<T>("users.me", (params ?? {}) as never),
            switch: <T = unknown>(params?: unknown) => call<T>("users.switch", (params ?? {}) as never),
        },
        voice: {
            change: <T = unknown>(params?: unknown) => call<T>("voice.change", (params ?? {}) as never),
            end: <T = unknown>(params?: unknown) => call<T>("voice.end", (params ?? {}) as never),
            events: <T = unknown>(params?: unknown) => call<T>("voice.events", (params ?? {}) as never),
            input: <T = unknown>(params?: unknown) => call<T>("voice.input", (params ?? {}) as never),
            interrupt: <T = unknown>(params?: unknown) => call<T>("voice.interrupt", (params ?? {}) as never),
            pause: <T = unknown>(params?: unknown) => call<T>("voice.pause", (params ?? {}) as never),
            played: <T = unknown>(params?: unknown) => call<T>("voice.played", (params ?? {}) as never),
            resume: <T = unknown>(params?: unknown) => call<T>("voice.resume", (params ?? {}) as never),
            start: <T = unknown>(params?: unknown) => call<T>("voice.start", (params ?? {}) as never),
        },
        web: {
            connect: <T = unknown>(params?: unknown) => call<T>("web.connect", (params ?? {}) as never),
            connections: <T = unknown>(params?: unknown) => call<T>("web.connections", (params ?? {}) as never),
            crawl: <T = unknown>(params?: unknown) => call<T>("web.crawl", (params ?? {}) as never),
            disconnect: <T = unknown>(params?: unknown) => call<T>("web.disconnect", (params ?? {}) as never),
            read: <T = unknown>(params?: unknown) => call<T>("web.read", (params ?? {}) as never),
            request: <T = unknown>(params?: unknown) => call<T>("web.request", (params ?? {}) as never),
        },
        work: {
            cancel: <T = unknown>(params?: unknown) => call<T>("work.cancel", (params ?? {}) as never),
            list: <T = unknown>(params?: unknown) => call<T>("work.list", (params ?? {}) as never),
            start: <T = unknown>(params?: unknown) => call<T>("work.start", (params ?? {}) as never),
            status: <T = unknown>(params?: unknown) => call<T>("work.status", (params ?? {}) as never),
        },
        workspace: {
            forget: <T = unknown>(params?: unknown) => call<T>("workspace.forget", (params ?? {}) as never),
            get: <T = unknown>(params?: unknown) => call<T>("workspace.get", (params ?? {}) as never),
            index: <T = unknown>(params?: unknown) => call<T>("workspace.index", (params ?? {}) as never),
            item: <T = unknown>(params?: unknown) => call<T>("workspace.item", (params ?? {}) as never),
            memory: <T = unknown>(params?: unknown) => call<T>("workspace.memory", (params ?? {}) as never),
            remember: <T = unknown>(params?: unknown) => call<T>("workspace.remember", (params ?? {}) as never),
            set: <T = unknown>(params?: unknown) => call<T>("workspace.set", (params ?? {}) as never),
        },
    };
}
