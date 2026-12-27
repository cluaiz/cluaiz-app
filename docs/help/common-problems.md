<!-- name: Cluaiz App common problems
description: Fixes for the most common Cluaiz App problems: the App cannot connect to the Engine, a model is not showing, a download fails, answers are slow or cut off, the model forgets, the theme changed, no sound, and settings that do nothing. -->

# Cluaiz App common problems

This page collects the problems people meet most often in the Cluaiz App and how to fix each one. Every answer
links to the page with the full details.

## The App cannot connect to the Engine

The input box says "Cluaiz Engine is offline...", the model menu says "Models unavailable", or Settings says
"Cluaiz Engine is Offline".

1. Check that the Engine runs: in a terminal, `cluaiz status`. Start it with `cluaiz serve`.
2. Check the port. **Settings > General** shows the address the App uses, for example
   `http://127.0.0.1:8011`. It must match the port the Engine listens on.
3. If you changed the port or host in Settings, restart the Engine. The new value is used at the next start.
4. If authentication is on, the App needs a key: press **Enter Token** and paste one.
5. A firewall or another program on the same port can block the connection.

Details: [Install and first start](../get-started/install.md#common-problems) and [General](../settings/general.md).

## My model is not showing in the model menu

- The download did not finish. Look in **Settings > Engine & Models > Background Tasks**, or in
  **Cluaiz Store > Models > Installed**.
- It is not a chat model. Embedding, speech and OCR models never appear in the chat model menu; they go in their
  own slots in [Engine and models](../settings/engine-models.md).
- It is a cloud model and the provider is not connected. See [Models](../models/models.md#cloud-models).
- The Engine is offline: the menu says "Models unavailable". See the section above.

Details: [Install a model](../models/install-a-model.md).

## The model list could not be loaded

The catalogue comes from cluaiz.com. Without internet, or when the site limits requests for a while, the list
cannot load. Press **Try again** later. Installed models keep working offline.

## Answers are slow

- The first answer after a start waits for the model to load. Press **Load Model** in
  [Engine and models](../settings/engine-models.md) first, or turn off Lazy Load.
- The model is too big for your graphics card, so part of it runs on the processor. Try a smaller model or a
  smaller quantization (for example Q4_K_M instead of Q8_0).
- **Model Load History** in Settings > Engine & Models shows where the model was placed (GPU or CPU).

## Answers are cut off, or the model forgets the start of the chat

The context window is full. Raise **Context Window Size** in [Inference](../settings/inference.md), start a new
chat for a new topic, or check Context Shifting in [Engine and models](../settings/engine-models.md).

## A tool asks before every run

The security mode is Sandboxed or Strict, or the chat's approvals menu is stricter. See
[Security and access](../settings/security.md).

## How do I change the theme?

Settings > Theme, then click one of the 8 theme cards. See [Change the theme](../themes/themes.md).

## The App looks yellow, too small or too big

- Yellow: Night light is on. See [Change the theme](../themes/themes.md#night-light-light-themes-only).
- Too small or too big: press **Ctrl 0** to reset the zoom. See
  [Text size and layout](../themes/text-and-layout.md).

## No sound or no notification

See [Notifications](../settings/notifications.md#common-problems).

## A setting does nothing

Look for the line "The Engine does not use this setting yet". Those switches have no effect in this version.
See [Settings](../settings/overview.md).

## Still stuck

Ask on [Discord](https://discord.gg/CYU6X9f7vd) or open an issue on
[GitHub](https://github.com/cluaiz/cluaiz-app/issues/new/choose). Say what you clicked, what you expected and
what happened, and leave out keys and tokens.
