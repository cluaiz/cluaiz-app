<!-- name: General settings in the Cluaiz App
description: What every setting in Settings > General of the Cluaiz App does: launch on startup, run in background, connection protocol, API port, API host, temporary media cleanup and Clean Now, with what to choose and what to avoid. -->

# General settings in the Cluaiz App

**Settings > General** holds how the App starts, how it reaches the Engine (protocol, port and host) and the
temporary files the Engine keeps. This page explains every setting on the tab, which value to choose, and what
happens after you change it.

![Scrolling through Settings > General: opening the Connection Protocol and API Host menus, setting Cleanup Policy to 7 days and back to Immediate, then pressing Clean Now](../assets/settings/settings-general.gif "Settings > General in the Cluaiz App")

## Login & Startup

### Launch on startup

Not available in this version. The switch is shown turned off and cannot be changed, because the App cannot yet
register itself to start with your computer. Start the App yourself, or start the Engine with your system's own
startup tools.

### Run in background

Only in the desktop App. When it is on, closing the main window keeps Cluaiz and its active extensions running,
with an icon in the system tray. Use the tray icon to open the window again or to quit. A **Quit Cluaiz** button
under the switch closes everything.

In a browser tab the switch is greyed out with the line "Closing a browser tab ends this App session." That is
expected: a web page cannot keep running after its tab is closed.

Turn it on if you want answers, downloads or flows to keep going while the window is closed. Leave it off if you
want closing the window to free the memory.

## Network & Connection

These three settings decide how the App talks to the Engine. A wrong value cuts the App off from the Engine, so
change them only when you know why.

### Connection Protocol

| Choice | What it means | When to use it |
| --- | --- | --- |
| HTTP REST API (Default) | The App talks to the Engine over HTTP on a local port, like any other program | Always works; the right choice for the browser App and for most people |
| Native IPC (Desktop) | The desktop App talks to the Engine through a named pipe (Windows) or a Unix socket, without a network port | Only in the desktop App, with an Engine that supports it |

The line under the menu shows the address in use, for example `Active Mode: HTTP REST API Gateway
(http://127.0.0.1:8011)`. If the protocol you pick does not work, the App says "Selected Engine connection is
unavailable" and you can switch back. This choice is saved in the App.

### API Port

The port of the Engine's HTTP address. The line under it shows the full address as "Target Gateway".

What happens when you pick another port:

1. The App asks you to confirm.
2. The App switches to the new port at once and writes the new port into the Engine's settings
   (`permission.json`).
3. The running Engine keeps listening on the old port. It uses the new port the next time it starts. Until
   then the App shows the Engine as offline.

So after a port change, restart the Engine. If the App then still cannot connect, the Engine may have been
started with the `CLUAIZ_PORT` environment variable, which wins over the saved port.

### API Host

Which network addresses the Engine listens on:

- **0.0.0.0 (All Interfaces - Default)**: other devices on your network can reach the Engine at your computer's
  address. If authentication is off (see [Security and access](security.md)), any of them can use it without a
  key.
- **127.0.0.1 (Local Loopback)**: only programs on this computer can reach it.
- **Type custom host...** at the bottom of the menu, then **Set**: one address of this computer, for example
  its network address. The Engine refuses to start on an address that does not belong to the computer.

Like the port, the new host is saved in the Engine's settings and is used the next time the Engine starts. The
`CLUAIZ_HOST` environment variable wins over it.

Choose 127.0.0.1 on a laptop you use on public Wi-Fi. Choose 0.0.0.0 only when you want to use the Engine from
another device, and then turn on API authentication.

## Temp Media & Storage

The Engine keeps temporary files in a `temp_media` folder: images and files downloaded from a link you sent,
generated charts and similar files that a model has read.

### Cleanup Policy

The menu is greyed out and marked **Not available yet**. In this version the Engine saves a cleanup choice
(**Immediate**, **1 day**, **7 days**, **30 days** or **Manual**) but has no code that deletes files on that
schedule, so the App no longer lets you pick one. The row shows the choice the Engine has saved. Use
**Clean Now** to free the space.

### Current Usage and Clean Now

**Current Usage** shows how much space the temporary files take and how many there are. **Clean Now** deletes
them at once and shows how much was freed. Chats, models and your own files are not touched.

## Common problems

### The App cannot connect to the Engine after I changed the port

The Engine still runs on the old port. Restart the Engine (stop it and run `cluaiz serve` again). If it was
started with `CLUAIZ_PORT`, either change that variable or set the App back to that port.

### Other devices on my network cannot reach the Engine

Set **API Host** to **0.0.0.0**, restart the Engine, and allow the port in your firewall. Use your computer's
network address (not 127.0.0.1) on the other device.

### Run in background cannot be turned on

You are using the App in a browser. The switch only works in the desktop App.
