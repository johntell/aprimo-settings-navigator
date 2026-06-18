# Aprimo Settings Navigator — Chrome Extension

A lightweight Chrome extension for quickly jumping between configuration and administration areas across any Aprimo DAM or Productivity environment.

## Features

- **Popup menu** — click the toolbar icon to see all nav areas and jump instantly
- **Sidebar** — toggle a persistent left-side panel (`Alt+A` or the toolbar button)
- **DAM / Productivity / All tabs** — filter links by product area
- **Custom / Favourites tab** — reorder items, hide items, add your own links with a custom label and emoji
- **Open in new tab** — available on every link in both the popup and sidebar
- **Per-environment notes** — scratch pad saved locally per Aprimo environment
- **Active page highlight** — shows which area you're currently in
- **Auto-detects environment** — works on trial, production, and brand portal domains

## Supported Domains

- `*.dam.aprimo.com`
- `*.aprimo.com`
- `*.demobrandportal.com`

## Navigation Areas

### DAM
| Area | Path |
|---|---|
| 🏠 Home | `/dam` |
| 🖼️ Browse | `/Assets/Records/Browse` |
| ⚡ Quick-Start Guide | `/System/Guides/home` |
| 🗂️ Classifications | `/System/Classifications` |
| 📝 Field Definitions | `/System/FieldDefinitions` |
| 🔍 Facet Config | `/System/Guides/Engine/EnterpriseSearchGuides/RegisteredFacets` |
| ⚙️ UI Editor | `/dam/management/contenttypes` |
| 🗃️ Manage Spaces | `/dam/management/spaces` |
| 🎨 Branding | `/dam/management/brandportals` |
| 📋 Rules | `/dam/management/rules` |

### Productivity
| Area | Path |
|---|---|
| 🔧 Operations Home | `/MarketingOps/#/my-aprimo` |
| 🛠️ Administration | `/MarketingOps/#/management/home` |
| 📑 Content Plans | `/MarketingOps/#/mo?PageID=766` |
| 🎯 Programs | `/MarketingOps/#/mo?PageID=1211` |
| 📌 Activities | `/MarketingOps/#/mo?PageID=1188` |
| 🏷️ Extended Attributes | `/MarketingOps/#/management/ExtendedAttributes` |
| 📬 Work Requests | `/MarketingOps/#/management/WorkRequestForms` |
| 📊 Data Collection | `/MarketingOps/#/mo?PageID=12141` |
| ✅ Checklists | `/MarketingOps/#/mo?PageID=12141&NavItem=StepChecklists` |
| 🔄 Workflow Templates | `/MarketingOps/#/mo?PageID=12141&NavItem=WorkflowTemplates` |
| ⚖️ Business Rules | `/MarketingOps/#/management/BusinessRules` |
| 🔩 System Parameters | `/MarketingOps/#/management/SystemParameters` |

### Both
| Area | Path |
|---|---|
| 👤 Users | `/MarketingOps/#/management/Users` |
| 👥 User Groups | `/MarketingOps/#/management/Groups` |

## Installation

### From the Chrome Web Store
Search for **Aprimo Settings Navigator** and click Install.

### Developer / Unpacked
1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select this folder
5. Pin the extension via the puzzle-piece Extensions menu

## Usage

- Navigate to any Aprimo page
- Click the toolbar icon to open the popup
- Use the **DAM / Productivity / All** tabs to filter links
- Click any item to navigate, or use the arrow icon to open in a new tab
- Click **Show Sidebar** (or press `Alt+A`) to toggle the persistent sidebar
- Switch to the **⭐ Custom** tab in the popup to reorder, hide, or add your own links

## Keyboard Shortcut

`Alt+A` — toggle the sidebar. If the shortcut isn't working, go to `chrome://extensions/shortcuts` and assign it manually (Chrome treats suggested keys as a hint, not a guarantee).

## Privacy

This extension does not collect or transmit any data. See [PRIVACY.md](PRIVACY.md).

## File Structure

```
aprimo-settings-navigator/
├── manifest.json      # Extension config, permissions, content script rules
├── background.js      # Service worker: nav items, sidebar toggle state
├── popup.html         # Popup shell
├── popup.css          # Popup styles
├── popup.js           # Popup logic
├── content.js         # Injected into Aprimo pages — builds/shows sidebar
├── content.css        # Sidebar styles (scoped to #aprimo-nav-sidebar)
├── PRIVACY.md         # Privacy policy
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```
