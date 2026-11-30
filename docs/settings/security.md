<!-- name: Security and access settings in the Cluaiz App
description: How Settings > Security & Access in the Cluaiz App works: Full Access, Sandboxed and Strict tool approval modes, API authentication and API keys, stream telemetry, model header, the audit log, and which switches the Engine does not use yet. -->

# Security and access settings in the Cluaiz App

**Settings > Security & Access** decides when a tool must ask you before it runs, whether other programs need a
key to use the Engine, and what extra data the chat stream carries. It also has the audit log of every Engine
call. All of it is saved in the Engine.

![Choosing Strict and then Sandboxed under Agent Execution Security Mode, then scrolling through API keys, agent permissions and privacy settings](../assets/settings/settings-security.gif "Tool approval modes and API keys")

## Agent Execution Security Mode

This decides which tool calls stop and ask you first ("Allow" or "Deny" in the chat).

| Mode | What runs without asking | What asks first |
| --- | --- | --- |
| Full Access | Every tool | A tool you set to always ask, and each call of a script or MCP tool while one of its permissions is off |
| Sandboxed (default) | Tools that only read; tools you set to always allow; read-only functions of an MCP server whose annotations you trust | MCP tools, tools that declare no permissions, tools set to confirm, and tools that use the internet, write files or run programs |
| Strict | Only tools you set to always allow | Every other tool call |

When a tool is installed, sensitive permissions are asked about in every mode (in Strict, every permission is).

Which to choose:

- **Sandboxed** for normal use. You see a question before anything changes files, runs a program or goes online.
- **Strict** when you try a new tool or a new model and want to see every call.
- **Full Access** only on a machine where nothing important can be harmed, for example a test virtual machine.

A single chat can be made stricter than this mode with its approvals menu in the chat box (see
[Chat](../chat/chat.md)), never looser.

## Security & SSO

**Require Login on Boot** and **API Key Storage** show "The Engine does not use this setting yet, so changing it
does nothing." They have no effect in this version.

## API Keys (Bearer Tokens)

### Require API Authentication

When on, every program that calls the Engine over HTTP must send a key in the `Authorization: Bearer <key>`
header. Requests without a valid key are refused. The App itself needs a key too; it asks for one with
**Enter Token** if it has none.

Turn it on when the Engine listens on all network addresses (API Host 0.0.0.0, see [General](general.md)) or on a
shared computer.

### Manage Engine API Keys

Up to 5 keys. **Generate New Key** makes one. The list shows each key masked, only its last characters visible,
with **Copy Token** and **Revoke Token** buttons.

- Copy a new key once and keep it in a password manager.
- Revoking the last key also turns **Require API Authentication** off, so you are not locked out. The App asks
  before it does that.
- Do not put keys in screenshots, chats, issues or code you share. Anyone with a key can use your Engine.

## Agent Permissions and WASM Firewall

**Auto-execute Shell Commands**, **Workspace Read Access** and **WASM Firewall Mode** show "The Engine does not
use this setting yet". Tool approvals are decided by the security mode above, not by these switches.

## Engine Security & Privacy

- **Stream Telemetry**: when on, the Engine adds extra details to the end of each chat answer it sends to the
  program that asked: how the context is used and which tools were attached. When off (the line says "No data
  leaves your machine"), only the normal usage counts are sent. In both cases the data goes only to the program
  that asked the Engine, for example the App; the Engine does not send it anywhere else.
- **Model Header**: when on, those details also name the loaded models. It only has an effect together with
  Stream Telemetry.

## Audit Log

![Scrolling to the Audit Log and pressing Show, which lists recent Engine calls with the caller, the time and the result](../assets/settings/settings-audit-log.gif "The audit log of Engine calls")

**Show** lists the most recent Engine method calls (up to 100): what was called, by whom, when, and whether it
worked. Use it to see what a program or a tool did through the Engine.

## Context & Memory Permissions

**Vectorize User Input**, **Vectorize AI Responses** and **Key-Value Cache (KV Cache)** show "The Engine does not
use this setting yet". The model memory that is used is set in [Chats and history](chats-history.md).

## Common problems

### The App asks for a token

Require API Authentication is on. Press **Enter Token** and paste one of your keys. If you have none, ask the
person who runs the Engine for one.

### A tool keeps asking before it runs

The mode is Sandboxed or Strict, or the chat is stricter. Approve it in the chat, or choose another mode here.
The chat's approvals menu can also be set back to "As in Settings".

### Another program gets "401" or "unauthorized"

It does not send a key. Add `Authorization: Bearer <key>` to its requests, using a key from this tab.
