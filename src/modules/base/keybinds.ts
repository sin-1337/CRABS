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
  if (
    !KeyManager.getContext("always")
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

  if (!KeyManager.getCategory("crabs")) {
    KeyManager.registerCategory({
      id: "crabs",
      name: { EN: translate("base.keybinds.category") },
    });
  }

  const actionWrapper = () => actionCallback();
  Object.defineProperty(actionWrapper, "name", {
    value: { EN: actionName },
    configurable: true,
    writable: true,
  });

  KeyManager.registerKeybinding({
    id: id,
    name: { EN: actionName },
    action: () => actionCallback(),
    description: { EN: description },
    contextIds: [],
    categoryId: "crabs",
    readonly: false,
    defaultKeyCombo: { key: key, modifiers: modifiers },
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
    const bind = KeyManager?.getKeybinding?.(bindId);
    if (!bind || !bind.keyCombo) return fallback;

    const mods = Array.from(bind.keyCombo.modifiers || []).join(" + ");
    let keyText = "";

    if (bind.keyCombo.key) {
      keyText =
        KeybindingManager?.ASCIIKeyboardMap?.[
          bind.keyCombo.key
        ] ?? "";
      if (!keyText) {
        keyText = String(bind.keyCombo.key)
          .replace("Key", "")
          .replace("Digit", "");
      }
    } else if (bind.keyCombo.char) {
      keyText = bind.keyCombo.char.toUpperCase();
    }

    if (!keyText && !mods) return fallback;
    return mods && keyText ? `${mods} + ${keyText}` : mods || keyText;
  } catch {
    return fallback;
  }
}
