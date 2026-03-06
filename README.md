# Aprimo Settings Navigator — Chrome Extension

A lightweight Chrome extension for quickly jumping between configuration areas in any Aprimo DAM trial environment.

## Features

- **Popup menu** — click the toolbar icon to see all nav areas and jump instantly
- **Sidebar mode** — toggle a persistent left-side panel with one click (or `Alt+Shift+A`)
- **Auto-detects trial number** — works on any `trial*.dam.aprimo.com` URL
- **Highlights current page** — shows which area you're in right now

## Navigation Areas

| Area | Path |
|---|---|
| 🏠 Home | `/dam` |
| ⚡ Quick-Start Guide | `/System/Guides/home` |
| ⚙️ UI Editor | `/dam/management/contenttypes` |
| 📝 Field Definitions | `/System/FieldDefinitions` |
| 🗂️ Classifications | `/System/Classifications` |
| 🔍 Facet Config | `/System/Guides/Engine/EnterpriseSearchGuides/RegisteredFacets` |
| 🎨 Branding | `/dam/management/brandportals` |

## Installation (Developer / Unpacked)

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `aprimo-dam-navigator/` folder
5. Pin the extension via the puzzle-piece Extensions menu

## Usage

- Navigate to any `trial*.dam.aprimo.com` page
- Click the extension icon → popup shows all nav areas, highlighted by current page
- Click any item to navigate instantly
- Click **Show Sidebar** (or press `Alt+Shift+A`) to toggle the left sidebar
- The sidebar slides in from the left and persists as you navigate within the SPA

## Keyboard Shortcut

`Alt+Shift+A` — toggle the sidebar. Can be changed at `chrome://extensions/shortcuts`.

## File Structure

```
aprimo-dam-navigator/
├── manifest.json      # Extension config, permissions, content script rules
├── background.js      # Service worker: nav items, sidebar toggle state
├── popup.html         # Popup shell
├── popup.css          # Popup styles
├── popup.js           # Popup logic
├── content.js         # Injected into Aprimo pages — builds/shows sidebar
├── content.css        # Sidebar styles (scoped to #aprimo-nav-sidebar)
└── icons/
    ├── icon.svg       # Source SVG
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```
