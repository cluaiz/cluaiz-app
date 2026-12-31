<!-- name: The Cluaiz Store
description: Find, install and update models, plugins, skills, connectors and apps in the Cluaiz Store, connect cloud providers, and see everything that is installed. -->

# The Cluaiz Store

Open the **Cluaiz Store** from the shop icon in the rail. Everything you can add to Cluaiz is on this one page.

| Tab | What it holds |
| --- | --- |
| Discover | Updates and running downloads, a model for this computer, and a choice from every other tab |
| Models | **Local**: GGUF and ONNX models that run on your computer. **Cloud**: providers you connect with your own key. See [Models](../models/models.md) |
| Plugins | Small programs a model can call, for example Math, Text, Time, Web Search and OCR |
| Skills | Instructions for one kind of work, for example code review or git |
| Connectors | MCP servers: programs that give a model access to files, git, web pages and more |
| Apps | Workspaces that open inside Cluaiz, from the packages you import |
| Installed | Everything you have, in one place |

Plugins, skills and connectors come from the public [Cluaiz Tools](https://github.com/cluaiz/cluaiz-tools)
registry.

## Find something

- The search at the top looks through every tab. Each tab has its own search too.
- **What do you want to do?** on Discover groups items by task, for example **Write code**.
- Every tab has **Discover** (what you can get) and **Installed** (what you have). For cloud providers it is
  **Connected**.
- **Filters** narrow a list, for example by topic, maker or use of the internet. The number beside a filter is how
  many items it leaves. Click a chosen filter again to take it away. On a narrow window the filters are behind the
  **Filters** button.

![The Discover tab: an update, recommended cards and the groups by task](../assets/toolkit/store.webp "The Cluaiz Store")

A card shows what the item does, an example of what you can ask, and what it reaches. Its button does the next
step: **Install**, **Download**, **Update**, **Connect**, **Open** or **Chat**. Click the card for the full page.

## Look before you install

The page of a package shows what it does, which permissions it asks for, its files and its README. A package can also have
a **preview**:

- One video stands first in the row, then up to five pictures. **Play video** loads the video from YouTube. Before you
  press it, nothing is asked from YouTube.
- Click a picture to see it large. Go on with the arrows, the arrow keys, or a swipe. **Esc** closes it.
- The first picture is also used on the package's recommended card under **Discover**.

A package without a preview shows its text and its files. To add pictures and a video to your own package, see
[preview in the package rules](https://github.com/cluaiz/cluaiz-tools/blob/main/docs/package-spec.md#preview-optional).

## Install a plugin

![Opening the plugins, choosing the Math plugin and pressing Install](../assets/toolkit/toolkit-install-plugin.gif "Install a plugin")

1. Open **Plugins**.
2. Press **Install** on a card, for example **Math**, or open the card first to read about it.
3. If it asks for a sensitive permission, choose **Answer** and decide.

The plugin is then under **Installed**, and you can use it in chat with **@** or the **+** menu (see
[Tools with @](../chat/chat.md#tools-with--and-the--menu)). **Manage** on its page has its permissions, API keys and
uninstall.

## Skills and connectors

A skill is a set of instructions the model follows for one kind of task. Connectors are MCP servers. Many need
another program on your computer: the card says so, for example "Needs Node" or "Needs uv". Install that program
first, or the connector will not start.

## Apps

To add an app, choose its `.tgz` package under **Apps > Install an extension
package**; you see what it asks for before it is installed. To make one, open the SDK under **Developer** in the rail.

## Mistakes and limits

- Installing a tool lets the model use it. Read what a tool does and which permissions it asks for before you
  install it. Sensitive permissions are asked at install time.
- Whether a tool asks before each run depends on [Security & Access](../settings/security.md) and on the
  chat's [approvals](../chat/chat.md#approvals).
- Small models do not always call tools well. If a tool is ignored, try a larger model or name the tool with @.
- Tools that use the internet (for example Web Search) need a connection; some work better with a free key, as
  their card says.
- If the Store says the Engine did not answer, you can still look around. Installing needs the connection.
