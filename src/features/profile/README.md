<!-- name: src/features/profile
description: Explains how Profile displays Engine account identity, manages organizations and team roles, and shows activity. -->

# Profile

[ProfilePage.tsx](ProfilePage.tsx) opens from the animated Profile button below
Settings or from `/profile`. [ProfileNavigation.tsx](ProfileNavigation.tsx)
shares the selected section between the App sidebar and tabs on narrow
screens or when the sidebar is collapsed.
The Profile header keeps the active organization picker beside the title.
Account details stack on narrow screens. API key count and controls share one card.
Account actions link to organization management and the owner's user directory.
`ProfileNotifications.tsx` shows successful Profile changes made on this device.
The shared action runner adds entries after the Engine confirms a change.
The inbox keeps the last 100 entries locally, scoped to the Engine connection
and signed-in user. It stores generic action labels, timestamps and read state.
API keys, names, backup paths and raw Engine errors stay out of the inbox.
On Engines with key security, the inbox also reads owner alerts from
`security.alerts`. A live `security.alert` event refreshes the inbox.
`security.alerts_read` records read status on the Engine.

[ProfileChats.tsx](ProfileChats.tsx) lists saved AI chats directly from the
active organization. New chat opens the shared Chat workspace. The draft keeps
its organization ID until the first message creates the Engine session. A
saved chat opens in the same workspace. In a team organization, the chat owner
or an organization admin can confirm organization-wide sharing or restrict
access to the owner and admins. The Engine enforces access on each request.

[ProfileTeam.tsx](ProfileTeam.tsx) shows the owner and members. Admins and owners
can add by user ID, change member roles, and confirm removals. The Engine accepts
Admin, Member and Viewer for member writes. Ownership comes from `orgs.get`.
Team and Usage appear when the active non-Personal organization has another
member. The first member can be added from Organizations.

[ProfileAccountControls.tsx](ProfileAccountControls.tsx) shows the Engine owner's
named API keys and limit. New key text is held only by the one-time dialog.
The owner can set expiry, addresses, CEP scopes and method groups, and
request limits in `ApiKeyRules.tsx`. The directory shows expiry, last use
and request windows. Show key requires both the Engine policy and that key
to use plain storage. Rotation requires confirmation.
The dialog also shows the user ID returned by `tokens.create`. The owner
directory reads `users.list` to show identities the Engine already knows.
[ProfileOrganizationSettings.tsx](ProfileOrganizationSettings.tsx) saves the
active organization's default chat access and scheduled-deletion delay through
`orgs.update`.
Company sign-in edits the Engine's OIDC issuer, audience, and role claim.
[ProfileUsage.tsx](ProfileUsage.tsx) uses the shared calendar for its UTC date
range and displays rows grouped by user and model. The CSV comes from the
Engine. Backup shows the path returned by the Engine, and the Profile header
shows the chat queue from `/health`.

The page reuses the App's icon, card, button, badge, dropdown, input, tabs, and
confirmation components. [useProfileQuery.ts](useProfileQuery.ts) cancels stale
reads when the selected data changes. A failed read can be retried from the
page. Failed mutations show the Engine error.

For a live check, use a disposable Engine home on port 8011. Open Profile in
Chrome, create and revoke a named API key, create a backup, and verify its
path. Create an organization, switch to it and add a member from Organizations.
Check usage and CSV against `usage.get`. Use the member's credentials to open
a shared chat with the Viewer role and check that its composer is hidden.
Organization deletion displays the Engine's scheduled date.

The 2026-12-06 isolated Chrome check covered key creation, clipboard copy,
limit errors, revocation, backup creation, queue count, Viewer membership,
OIDC settings save, populated usage and CSV export, and scheduled deletion.
The read-only chat test used a separate browser identity with a real Engine key.

The organization chat check opened a saved transcript, confirmed both sharing
changes in the Engine, and verified that opening a blank draft created no
session. Sending the first message stored it in the draft's organization even
after the test switched the Engine's active organization.

| Pending | Dependency |
| --- | --- |
| Account editing and fine-grained App sharing | Account update and per-user App permissions APIs |
