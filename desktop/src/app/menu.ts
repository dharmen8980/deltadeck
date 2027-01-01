// Application menu: macOS-standard app menu (About, Settings, Hide, Quit); on Linux the settings
// and Quit live in File. Devtools only when unpackaged.

import { app, Menu, MenuItemConstructorOptions, shell } from "electron";
import { HOMEPAGE } from "../constants/app";
import { ACCELERATORS as K } from "../constants/menu";
import type { Command, FindAction } from "../shared/contract";

export interface MenuActions {
  allowEdit: boolean;
  openFolder(): void;
  setAllowEdit(on: boolean): void;
  showLogs(): void;
  openDataFolder(): void;
  /** Edit > Find / Find Next / Find Previous (shared/page-events.ts) */
  find(action: FindAction): void;
  /** Edit > Edit File / Done Editing, Go > Back / Forward (shared/page-events.ts) */
  command(command: Command): void;
}

export function buildMenu(a: MenuActions): void {
  const mac = process.platform === "darwin";
  const dev = !app.isPackaged;
  const settings: MenuItemConstructorOptions = {
    label: "Settings",
    submenu: [{ label: "Allow editing", type: "checkbox", checked: a.allowEdit, click: (i) => a.setAllowEdit(i.checked) }],
  };
  const template: MenuItemConstructorOptions[] = [
    ...(mac ? [{
      label: app.name,
      submenu: [
        { role: "about" }, { type: "separator" }, settings, { type: "separator" },
        { role: "hide" }, { role: "hideOthers" }, { role: "unhide" }, { type: "separator" }, { role: "quit" },
      ] as MenuItemConstructorOptions[],
    }] : []),
    {
      label: "File",
      submenu: [
        { label: "Open Folder…", accelerator: K.openFolder, click: () => a.openFolder() },
        { type: "separator" },
        ...(mac ? [{ role: "close" }] : [settings, { type: "separator" }, { role: "quit" }]) as MenuItemConstructorOptions[],
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" }, { role: "redo" }, { type: "separator" },
        { role: "cut" }, { role: "copy" }, { role: "paste" },
        ...(mac ? [{ role: "pasteAndMatchStyle" }, { role: "delete" }, { role: "selectAll" }]
          : [{ role: "delete" }, { type: "separator" }, { role: "selectAll" }]) as MenuItemConstructorOptions[],
        { type: "separator" },
        { label: "Find…", accelerator: K.find, click: () => a.find("open") },
        { label: "Find Next", accelerator: K.findNext, click: () => a.find("next") },
        { label: "Find Previous", accelerator: K.findPrevious, click: () => a.find("prev") },
        { type: "separator" },
        // the page decides whether the open file can be edited (as for the header's Edit button)
        { label: "Edit File", accelerator: K.editFile, click: () => a.command("edit") },
        // Esc in the page; a menu accelerator would take Esc from dialogs and menus
        { label: "Done Editing", click: () => a.command("done") },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload" }, { role: "forceReload" },
        ...(dev ? [{ role: "toggleDevTools" }] : []) as MenuItemConstructorOptions[],
        { type: "separator" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" },
        { type: "separator" }, { role: "togglefullscreen" },
      ],
    },
    {
      label: "Go",
      submenu: [
        { label: "Back", accelerator: K.back, click: () => a.command("back") },
        { label: "Forward", accelerator: K.forward, click: () => a.command("forward") },
      ],
    },
    { role: "windowMenu" },
    {
      role: "help",
      submenu: [
        { label: "Show Logs", click: () => a.showLogs() },
        { label: "Open Data Folder", click: () => a.openDataFolder() },
        { type: "separator" },
        { label: "Project Homepage", click: () => void shell.openExternal(HOMEPAGE) },
        ...(mac ? [] : [{ type: "separator" }, { role: "about" }]) as MenuItemConstructorOptions[],
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
