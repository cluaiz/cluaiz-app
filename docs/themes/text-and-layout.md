<!-- name: Text size, font and layout in the Cluaiz App
description: How to change the font, text size, panel style, panel shadow, body and sidebar shade, density, zoom, reduce motion and borders in the Cluaiz App, plus the sidebar and the tablet and phone layouts. -->

# Text size, font and layout in the Cluaiz App

This page covers the lower part of **Settings > Theme**: the font, the text size, how the panels sit in the
window, density, zoom, reduce motion and borders. It also shows how to fold the sidebar and how the App looks
on a tablet or phone width. The themes, accent colours and night light are on
[Change the theme](themes.md).

Like the rest of the Theme tab, these settings are saved in the App on this device, not in the Engine. Every
change shows at once.

## Font

![Opening the Font menu, typing in its search box and choosing Poppins, then Lora (Serif), then System (Default), with the whole Settings page changing typeface each time](../assets/themes/theme-font.gif "Change the font of the Cluaiz App")

**Font** sets the typeface of the whole App, chat included. The menu has a search box and 25 choices:

- **System (Default)** uses your computer's own interface font. It needs no download.
- Sans fonts such as Inter, Roboto, Poppins, Open Sans or IBM Plex Sans.
- Code fonts marked **(Code)**, such as JetBrains Mono or Fira Code, if you like a fixed-width look everywhere.
- Serif fonts marked **(Serif)**, such as Lora or Merriweather, and display fonts such as Oswald or Silkscreen.

Every font other than System is downloaded from Google Fonts the first time it is used, so the first switch
needs the internet. Each name in the menu is drawn in its own font, so this page downloads them when it opens.
Offline, a font that was never downloaded falls back to a standard font.

## Text size

![Dragging the Text size slider to 18 px so all text grows, then down to 11 px, then pressing Default to go back to 14 px](../assets/themes/theme-text-size.gif "Make the text bigger or smaller in the Cluaiz App")

**Text size** changes the size of all text in the App, chat answers included, from 11 px to 18 px. The default is
14 px; **Default** sets it back. The Settings page itself changes while you drag, so it is its own preview.

Only text changes. Spacing, icons and buttons keep their size. If you want everything bigger (for example on a
large monitor or for weak eyes), use **Zoom** below instead, or both.

## Panel style and panel shadow

![Clicking the panel style tiles Flat, Islands, Bordered and Floating, then the Panel shadow choices None, Inside and Outside](../assets/themes/theme-panel-style.gif "Panel style: Flat, Floating, Islands or Bordered")

**Panel style** decides how the sidebar and the main area sit in the window. Each tile shows a small picture.

| Style | What you see |
| --- | --- |
| Flat | No gaps and no rounding. Everything fills the window edge to edge. |
| Floating (default) | The main area is a rounded panel with a soft shadow. |
| Islands | The icon rail, the sidebar and the main area are three rounded cards with small gaps between them. |
| Bordered | Rounded panels with a thin line around them and no shadow. |

**Panel shadow** shows only for Floating and Islands:

- **None**: no shadow.
- **Outside** (default): the panels look lifted off the window.
- **Inside**: the panels look pressed into the window.

On a phone-width window the App always draws Flat to save space. Your chosen style comes back on a wider window.

## Body shade and sidebar shade

![Dragging Body shade darker and then lighter, pressing Default, then doing the same with Sidebar shade](../assets/themes/theme-shades.gif "Make the main panel or the sidebar darker or lighter")

These two sliders change the theme's colours a little, in every panel style:

- **Body shade**: the colour of the main panel (where the chat is). Left is darker, right is lighter.
- **Sidebar shade**: the colour of the sidebar, the title bar and the window frame around the panels.

The number goes from 0 to 100. **50 (Default)** is the theme's own colour. Use them when the main panel and the
sidebar look too similar, or too different, on your screen.

## Density and zoom

![Switching Density to Compact and back to Comfortable, then pressing Zoom in twice, Zoom out four times and Reset to 100 percent](../assets/themes/theme-density-zoom.gif "Density and zoom in the Cluaiz App")

- **Density**: **Comfortable** (default) or **Compact**. Compact makes spacing and text in the whole App a little
  smaller (about 6%), so more fits on the screen. Some parts use fixed sizes and do not shrink.
- **Zoom**: the size of everything in the App, from 50% to 150% in steps of 10%. Use the minus and plus buttons,
  Ctrl and the mouse wheel, or the keys **Ctrl -**, **Ctrl +** and **Ctrl 0** from anywhere in the App (Cmd on
  a Mac). **Reset** (or Ctrl 0) goes back to 100%.

## Reduce motion and borders

![Turning Reduce motion on and off, then dragging Borders and contrast to None and then to High contrast, then pressing Default](../assets/themes/theme-motion-borders.gif "Reduce motion and change border contrast")

- **Reduce motion**: stops transitions and icon animations. Turn it on if movement on screen bothers you, or on
  a slow computer.
- **Borders and contrast**: the slider goes None, Soft, Default, Strong and High contrast. Left hides the lines
  between areas. Right makes borders stronger and text darker. **Default** puts it back in the middle.

## The sidebar

![Folding the chat list away with Ctrl + B and opening it again](../assets/themes/layout-sidebar.gif "Fold and open the sidebar")

**Ctrl + B** folds the chat list away and brings it back. **Ctrl + Shift + B** hides it completely. Both keys can be changed in
[Keyboard shortcuts](../settings/settings.md#keyboard-shortcuts).

## Tablet and phone widths

The App works from a window 300 px wide. It changes its layout by width:

| Width | Layout |
| --- | --- |
| 1024 px and wider (desktop) | Rail, chat list and page side by side |
| 640 px to 1023 px (tablet) | The rail stays; the chat list opens over the page as a drawer. Tap beside it to close it. |
| Under 640 px (phone) | One pane at a time: the list, or the page with a **Back** bar at the top |

![At tablet width, opening the chat list as a drawer over the page and closing it by tapping beside it](../assets/themes/layout-tablet.gif "The Cluaiz App at tablet width")

![At phone width, opening the Toolkit, a model page with a Back bar, then Settings and the Theme tab one pane at a time](../assets/themes/layout-phone.gif "The Cluaiz App at phone width")

On a phone width, Settings shows its menu first, then one tab at a time with **Back**.

## Common problems

### How do I make the text bigger in the Cluaiz App?

Settings > Theme > **Text size**: drag right, up to 18 px. To make buttons and icons bigger too, press
**Ctrl +** (Zoom).

### Everything is too small or too big

Zoom was changed, maybe by pressing Ctrl and + or - by accident. Press **Ctrl 0** to go back to 100%.

### The font did not change

The first switch to a font downloads it. Without internet the App shows a standard font. Try again online, or
pick **System (Default)**.

### The App looks wrong after many changes

Press **Ctrl 0** for zoom, set Density to **Comfortable**, and press **Default** next to Text size, Body shade,
Sidebar shade and Borders and contrast.
