/**
 * CRABS Game Context & Map State Utilities
 *
 * Environment checks for location blocks, blindness conditions, map views,
 * and key interactions.
 *
 * @module base/context
 */

import { translate } from "./localization";

/**
 * Checks if location sharing aids and compasses are disabled by room settings or blindness.
 *
 * @returns {boolean} True if compass indicators must be suppressed.
 */
export function isCompassBlocked(): boolean {
  // 1. Room-level opt-out tag
  if (
    ChatRoomData?.BlockCategory.includes("Location")
  ) {
    return true;
  }

  // 2. Blindness check (Global helper fallback + instance method check)
  return Player.GetBlindLevel() > 0;
}

/**
 * Checks if the player is currently inside an active dungeon canvas map view.
 *
 * @returns {boolean} True if player is on a map.
 */
export function isMap(): boolean {
  return ChatRoomMapViewIsActive();
}

/**
 * Drops one or all keys currently held by the player in map mode.
 *
 * @param target - Target key category ("bronze" | "silver" | "gold" | "all").
 * @returns {boolean} True if at least one key was dropped.
 */
export function dropMapKey(
  target: "bronze" | "silver" | "gold" | "all",
): boolean {

  if (!isMap()) {
    ChatRoomSendLocal(translate("base.dropkeys_not_map"));
    return false;
  }

  const pState = Player?.MapData?.PrivateState;
  if (!pState) return false;

  let droppedAny = false;

  const tryDrop = (
    keyProp: "HasKeyBronze" | "HasKeySilver" | "HasKeyGold",
    colorKey: string,
  ) => {
    if (pState[keyProp]) {
      pState[keyProp] = false;
      droppedAny = true;
      ChatRoomSendLocal(
        translate("base.dropkeys_dropped", {
          color: translate(`base.keys.${colorKey}`),
        }),
      );
    }
  };

  if (target === "bronze" || target === "all")
    tryDrop("HasKeyBronze", "bronze");
  if (target === "silver" || target === "all")
    tryDrop("HasKeySilver", "silver");
  if (target === "gold" || target === "all") tryDrop("HasKeyGold", "gold");

  return droppedAny;
}
