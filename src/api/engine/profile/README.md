<!-- name: src/api/engine/profile
description: Maps Profile operations to the App's existing CEP client. -->

# Profile API

[profile.api.ts](profile.api.ts) uses the shared CEP client for account identity,
organization selection and membership, API keys, sign-in settings, usage and backups. The Engine owns
account identity, access checks, the active organization, and recorded usage.
Profile keeps no independent copy of that data.

Use `users.me` to reload identity and memberships after an organization change.
`users.switch` accepts `null` to return to the personal organization.
`users.list` returns the Engine owner's user directory.
`orgs.add_member` serves both adding a user and changing their assignable role.
`orgs.update` accepts the organization settings object for default chat sharing and
the deletion delay.
`usage.get` takes the UTC date range and organization ID for JSON and CSV.
`system.backup` returns the completed backup path.
The adapter reads named API key metadata from `tokens.list`. It returns the
issued key to Profile after `tokens.create` or `tokens.rotate`, and requests
`tokens.show` only when the owner explicitly reveals a plain key.
`config.get` and `config.set` use the `auth` section. Saving company sign-in
passes its OIDC settings as a patch.
`security.api.ts` uses the same client for access logs, summaries, alerts and
marking alerts read. The key policy save preserves the migration note returned
by the Engine, including its backup path.

Run the App type check with `node node_modules/typescript/bin/tsc -p app/tsconfig.json --noEmit`.
For a live check, open Profile with an isolated Engine and exercise the steps
in the [Profile UI README](../../../features/profile/README.md).

| Pending | Dependency |
| --- | --- |
| Account editing and email/password setup | Account update and credential APIs |
