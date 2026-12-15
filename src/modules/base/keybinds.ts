/**
 * CRABS Keybindings Module
 *
 * Integrates CRABS shortcut actions with Bondage Club's KeyManager engine.
 *
 * @module base/keybinds
 */

import { translate } from "./localization";

/**
 * Registers an interactive keybinding with the host game's KeyManager.
 *
 * @param id - Unique binding identifier.
 * @param actionName - Display name of the action.
 * @param description - Detailed description shown in hotkey settings.
 * @param key - Default primary key string.
 * @param actionCallback - Handler invoked when key combination triggers.
 * @param modifiers - Modifier key set (default: Ctrl + Alt).
 */
export function registerKeybind(
  id: string,
  actionName: string,
  description: string,
  key: string,
  actionCallback: () => boolean,
  modifiers: Set<string> = new Set(["Ctrl", "Alt"]),
): void {
  const globalWindow = window;
  if (
    !globalWindow.KeyManager ||
    !globalWindow.KeyManager.getContext("always")
  ) {
    setTimeout(
      () =>
        registerKeybind(
          id,
          actionName,
          description,
          key,
          actionCallback,
          modifiers,
        ),
      500,
    );
    return;
  }

  if (!globalWindow.KeyManager.getCategory("crabs" as any)) {
    globalWindow.KeyManager.registerCategory({
      id: "crabs" as any,
      name: { EN: translate("base.keybinds.category") },
    });
  }

  const actionWrapper = () => actionCallback();
  Object.defineProperty(actionWrapper, "name", {
    value: { EN: actionName },
    configurable: true,
    writable: true,
  });

  globalWindow.KeyManager.registerKeybinding({
    id: id,
    name: { EN: actionName },
    action: () => actionCallback(),
    description: { EN: description },
    contextIds: [],
    categoryId: "crabs" as any,
    readonly: false,
    defaultKeyCombo: { key: key as any, modifiers: modifiers as any },
  });
}

/**
 * Resolves the human-readable shortcut string for a registered keybind ID.
 */
export function getKeybindString(
  bindId: string,
  fallback: string = "Unbound",
): string {
  try {
    const globalWindow = window;
    const bind = globalWindow.KeyManager?.getKeybinding?.(bindId);
    if (!bind || !bind.keyCombo) return fallback;

    const mods = Array.from(bind.keyCombo.modifiers || []).join(" + ");
    let keyText = "";

    if ("key" in bind.keyCombo && bind.keyCombo.key) {
      keyText =
        globalWindow.KeybindingManager?.ASCIIKeyboardMap?.[
          bind.keyCombo.key
        ] ?? "";
      if (!keyText) {
        keyText = String(bind.keyCombo.key)
          .replace("Key", "")
          .replace("Digit", "");
      }
    } else if ("char" in bind.keyCombo && bind.keyCombo.char) {
      keyText = bind.keyCombo.char.toUpperCase();
    }

    if (!keyText && !mods) return fallback;
    return mods && keyText ? `${mods} + ${keyText}` : mods || keyText;
  } catch {
    return fallback;
  }
}
