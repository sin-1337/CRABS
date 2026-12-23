// type sin.1337 in the secret checklist page to earn a special unique achievement!

export type AchievementId =
  | "rave"
  | "flunk_out"
  | "dunce"
  | "pinched"
  | "speed_demon"
  | "my_hero"
  | "cheater";

export interface AchievementDefinition {
  id: AchievementId;
  titleKey: string;
  unlockedTextKey: string;
  iconKey:
    | "checklist_rave"
    | "checklist_flunk"
    | "checklist_dunce"
    | "checklist_pinch"
    | "checklist_speed_demon"
    | "checklist_my_hero"
    | "checklist_cheater";
  secret?: boolean;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: "rave",
    titleKey: "base.checklist.rave.title",
    unlockedTextKey: "base.checklist.rave.desc",
    iconKey: "checklist_rave",
  },
  {
    id: "flunk_out",
    titleKey: "base.checklist.flunk_out.title",
    unlockedTextKey: "base.checklist.flunk_out.desc",
    iconKey: "checklist_flunk",
  },
  {
    id: "dunce",
    titleKey: "base.checklist.dunce.title",
    unlockedTextKey: "base.checklist.dunce.desc",
    iconKey: "checklist_dunce",
  },
  {
    id: "pinched",
    titleKey: "base.checklist.pinched.title",
    unlockedTextKey: "base.checklist.pinched.desc",
    iconKey: "checklist_pinch",
  },
  {
    id: "speed_demon",
    titleKey: "base.checklist.speed_demon.title",
    unlockedTextKey: "base.checklist.speed_demon.desc",
    iconKey: "checklist_speed_demon",
  },
  {
    id: "my_hero",
    titleKey: "base.checklist.my_hero.title",
    unlockedTextKey: "base.checklist.my_hero.desc",
    iconKey: "checklist_my_hero",
  },
  {
    id: "cheater",
    titleKey: "base.checklist.cheater.title",
    unlockedTextKey: "base.checklist.cheater.desc",
    iconKey: "checklist_cheater",
    secret: true,
  },
];

const ACHIEVEMENTS_STORAGE_KEY = "CRABS_Achievements";
const TUTORIAL_STORAGE_KEY = "CRABS_TutorialState";
const ACCOUNT_SETTINGS_KEY = "CRABS_Achievements";

export const CHECKLIST_UPDATED_EVENT = "CRABS:checklist-updated";

type ChecklistNotifier = (entry: AchievementDefinition) => void;
let checklistNotifier: ChecklistNotifier | null = null;
const deferredChecklistNotifications: AchievementId[] = [];

/**
 * Registers the toast notification handler invoked whenever a new checklist item is checked off.
 */
export function registerChecklistNotifier(notifier: ChecklistNotifier): void {
  checklistNotifier = notifier;
}

function notifyChecklistUpdated(unlockedId?: AchievementId): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(
      new CustomEvent(CHECKLIST_UPDATED_EVENT, { detail: { id: unlockedId } }),
    );
  } catch {
    // Ignore event dispatch errors in non-DOM test environments
  }
}

function isCloudSyncEnabled(): boolean {
  try {
    return !window.CRABS_Settings?.localOnlyMode;
  } catch {
    return true;
  }
}

function syncAchievementsToAccount(list: AchievementId[]): void {
  if (!isCloudSyncEnabled()) return;
  try {
    const globalWin = window;
    const player = globalWin.Player;
    if (!player) return;
    if (!player.ExtensionSettings) player.ExtensionSettings = {};

    player.ExtensionSettings[ACCOUNT_SETTINGS_KEY] = JSON.stringify(list);
    if (typeof globalWin.ServerPlayerExtensionSettingsSync === "function") {
      globalWin.ServerPlayerExtensionSettingsSync(ACCOUNT_SETTINGS_KEY);
    } else if (typeof globalWin.ServerAccountUpdate?.QueueData === "function") {
      globalWin.ServerAccountUpdate.QueueData(
        {
          ExtensionSettings: player.ExtensionSettings,
        },
        true,
      );
    }
  } catch {
    // Ignore account sync errors
  }
}

/**
 * Returns all unlocked CRABS checklist IDs from localStorage
 * and (when Cloud Sync is enabled) the player's account ExtensionSettings.
 */
export function getUnlockedAchievements(): AchievementId[] {
  const unlocked = new Set<AchievementId>();
  let syncedFromAccount = false;

  try {
    const raw = localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          unlocked.add(id as AchievementId);
        }
      }
    }
  } catch {
    // Ignore malformed storage
  }

  if (isCloudSyncEnabled()) {
    try {
      const rawAcct = window.Player?.ExtensionSettings?.[
        ACCOUNT_SETTINGS_KEY
      ];
      if (rawAcct) {
        const parsedAcct =
          typeof rawAcct === "string" ? JSON.parse(rawAcct) : rawAcct;
        if (Array.isArray(parsedAcct)) {
          for (const id of parsedAcct) {
            if (!unlocked.has(id as AchievementId)) {
              unlocked.add(id as AchievementId);
              syncedFromAccount = true;
            }
          }
        }
      }
    } catch {
      // Ignore malformed account achievement data
    }
  }

  const result = Array.from(unlocked);
  if (syncedFromAccount) {
    try {
      localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(result));
    } catch {
      // Ignore storage quota errors
    }
  }
  return result;
}

export interface UnlockAchievementOptions {
  notify?: boolean;
  defer?: boolean;
}

/**
 * Dispatches the toast notification for a checklist item by ID.
 */
export function notifyAchievement(id: AchievementId): void {
  const entry = ACHIEVEMENTS.find((a) => a.id === id);
  if (entry && checklistNotifier) {
    try {
      checklistNotifier(entry);
    } catch {
      // Ignore notification errors
    }
  }
}

/**
 * Flushes any checklist notifications that were deferred (e.g. while the tutorial overlay was open).
 */
export function flushDeferredChecklistNotifications(): void {
  if (deferredChecklistNotifications.length === 0) return;
  const pending = deferredChecklistNotifications.splice(
    0,
    deferredChecklistNotifications.length,
  );
  for (const id of pending) {
    notifyAchievement(id);
  }
}

/**
 * Checks whether a checklist item is currently unlocked.
 */
export function hasAchievement(id: AchievementId): boolean {
  return getUnlockedAchievements().includes(id);
}

/**
 * Unlocks a checklist item by ID, persists it locally, syncs to the account
 * (unless Disable Cloud Sync is enabled), fires a checklist notification
 * (or defers it until flushed), and emits a live-refresh event for open checklist views.
 * Returns true if it was newly checked off.
 */
export function unlockAchievement(
  id: AchievementId,
  options: UnlockAchievementOptions = {},
): boolean {
  const current = getUnlockedAchievements();
  if (current.includes(id)) return false;

  current.push(id);
  try {
    localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
  syncAchievementsToAccount(current);

  const shouldNotify = options.notify ?? true;
  if (shouldNotify) {
    if (options.defer) {
      if (!deferredChecklistNotifications.includes(id)) {
        deferredChecklistNotifications.push(id);
      }
    } else {
      notifyAchievement(id);
    }
  }
  notifyChecklistUpdated(id);
  return true;
}

/**
 * DRY alias for {@link unlockAchievement}.
 */
export const addAchievement = unlockAchievement;

/**
 * Resets all CRABS checklist items (local + tutorial flags + account sync if enabled).
 */
export function resetAllAchievements(): void {
  deferredChecklistNotifications.length = 0;
  try {
    localStorage.removeItem(ACHIEVEMENTS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }

  try {
    const tutRaw = localStorage.getItem(TUTORIAL_STORAGE_KEY);
    if (tutRaw) {
      const tutParsed = JSON.parse(tutRaw);
      if (tutParsed && typeof tutParsed === "object") {
        tutParsed.achievements = [];
        tutParsed.forcedQuitBySpank = false;
        localStorage.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify(tutParsed));
      }
    }
  } catch {
    // Ignore malformed tutorial storage
  }

  syncAchievementsToAccount([]);

  notifyChecklistUpdated();
}
