/**
 * @fileoverview CRABS Orchestrator & Lifecycle Module
 *
 * Coordinates mod bootstrap routines, cross-module UI hooks, room state synchronization,
 * banner injection timers, native screen lifecycle integrations, and the OnlineProfile
 * DOM font normalization controls within the Bondage Club ecosystem.
 *
 * @module Orchestrator
 */

import { CRABS_Base, Drawer } from "@/modules/base";
import { Settings } from "@/modules/settings";
import { ModSDKModAPI } from "bondage-club-mod-sdk";
import { Roster } from "@/modules/roster";
import { Banner } from "@/modules/banner";
import { Assets } from "@/modules/base";
import { Notification } from "@/modules/notifications";

import locals from "./i18n.json";

// BC Globals (Declared for strict TypeScript if needed, though they exist at runtime)
declare const ChatRoomData: any;
declare const CurrentScreen: any;
declare const Player: any;

/**
 * DOM IDs for the OnlineProfile normalization button and native BC profile elements.
 * @constant
 */
const PROFILE_NORMALIZE_BTN = {
  x: 210,
  y: 60,
  width: 95,
  height: 90,
} as const;
const PROFILE_NORMALIZE_BTN_ID = "CRABS_ProfileNormalizeBtn";
const BC_PROFILE_DESC_INPUT_ID = "online-profile-description-input";
const BC_PROFILE_NOTES_INPUT_ID = "online-profile-owners-notes-input";

/**
 * Core orchestrator controller managing initialization hooks, global navigation event listeners,
 * UI drawer visibility states, banner rendering dispatch, and profile screen augmentations.
 *
 * @extends {CRABS_Base}
 */
export class Orchestrator extends CRABS_Base {
  /**
   * Singleton reference for global delegate calls and banner redraws.
   * @type {Orchestrator | null}
   */
  public static instance: Orchestrator | null = null;

  /**
   * Tracks the last synchronized chat room ID to prevent redundant transitions or premature banner triggers.
   * @private
   * @type {any}
   */
  private crabsLastRoomID: any = null;

  /**
   * Tracks whether the map was strictly the active view to reliably detect map <-> normal transitions.
   * @private
   * @type {boolean | null}
   */
  private crabsLastViewIsMap: boolean | null = null;

  /**
   * Active reference to the Roster module for counter aggregates.
   * @private
   * @type {Roster}
   */
  private rosterModule: Roster;

  /**
   * Active reference to the Banner module for chat header banner creation.
   * @private
   * @type {Banner}
   */
  private bannerModule: Banner;

  /** is the compass feature blocked by admins **/
  private crabsLastLocationBlocked: boolean | null = null;

  /**
   * Constructs the Orchestrator module instance, initializes base i18n dictionaries under the "profile" namespace,
   * binds submodules, and registers engine hooks.
   *
   * @param {ModSDKModAPI} CRABS - The mod SDK API instance.
   * @param {Roster} roster - Active Roster module reference.
   * @param {Banner} banner - Active Banner module reference.
   */
  constructor(CRABS: ModSDKModAPI, roster: Roster, banner: Banner) {
    super(CRABS, "profile", locals);
    Orchestrator.instance = this;
    this.rosterModule = roster;
    this.bannerModule = banner;
    this.initHooks();
  }

  /**
   * Static helper allowing external submodules to trigger an immediate banner redraw.
   *
   * @returns {void}
   */
  public static redrawBanner(): void {
    Orchestrator.instance?.drawbanner(true);
  }

  /**
   * Normalizes Unicode text by converting Math Alphanumerics, Fullwidth symbols,
   * and stripping stacked Zalgo diacritical marks.
   *
   * @private
   * @param {string} text - Raw input string.
   * @returns {string} Cleaned plain text.
   */
  private normalizeProfileText(text: string): string {
    if (!text) return "";
    let cleaned = text.normalize("NFKD");
    cleaned = cleaned.replace(/\p{M}/gu, "");
    cleaned = cleaned.replace(/[\u200B-\u200D\uFEFF]/g, "");
    return cleaned;
  }

  /**
   * Detects whether WCE's personal player notes view is actively open.
   * @private
   * @returns {boolean} True if WCE notes are active.
   */
  private isWceNotesActive(): boolean {
    const noteInput = document.getElementById("bceNoteInput");
    return Boolean(noteInput && !noteInput.classList?.contains("bce-hidden"));
  }

  private checkMapLocationBlockNotice(isMapView?: boolean): void {
    const globalWin = window;
    const onMap =
      isMapView ??
      (typeof globalWin.ChatRoomMapViewIsActive === "function"
        ? globalWin.ChatRoomMapViewIsActive()
        : typeof globalWin.ChatRoomIsViewActive === "function"
          ? globalWin.ChatRoomIsViewActive("Map")
          : false);

    if (!onMap) {
      this.crabsLastLocationBlocked = null;
      return;
    }

    const roomData = globalWin.ChatRoomData;
    const isBlocked = Boolean(
      Array.isArray(roomData?.BlockCategory) &&
      roomData.BlockCategory.includes("Location"),
    );

    if (isBlocked && this.crabsLastLocationBlocked !== true) {
      Notification.send({
        title: "Compass Disabled",
        message: "Location share blocked by admin, compass disabled",
        type: "Warning",
        duration: 5000,
      });
    }

    this.crabsLastLocationBlocked = isBlocked;
  }

  /**
   * Resolves the URL for the CRABS logo asset used on the profile normalization button.
   *
   * @private
   * @returns {string} Asset URL or empty string if unavailable.
   */
  private getProfileLogoSrc(): string {
    try {
      return `${(Assets as any).IMAGES.basePath}${(Assets as any).IMAGES.image.logo.file}`;
    } catch {
      return "";
    }
  }

  /**
   * Toggles font/Zalgo normalization on the active OnlineProfile textarea and underlying character data.
   *
   * @private
   * @param {{ memberNumber: number | null; rawText: string | null }} profileCache - Active profile cache.
   * @returns {void}
   */
  private toggleProfileNormalization(profileCache: {
    memberNumber: number | null;
    rawText: string | null;
  }): void {
    const globalWin = window;
    const targetChar = globalWin.InformationSheetSelection;
    const mode =
      globalWin.OnlineProfile?.mode ?? globalWin.OnlineProfileMode ?? "description";
    const isDescriptionMode =
      mode === "description" || mode === "Description";

    const input = (isDescriptionMode
      ? document.getElementById(BC_PROFILE_DESC_INPUT_ID) ||
        document.getElementById("DescriptionInput")
      : document.getElementById(BC_PROFILE_NOTES_INPUT_ID) ||
        document.getElementById("DescriptionInput")) as HTMLTextAreaElement | null;
    const wceRichDiv = document.getElementById("bceRichOnlineProfile");

    let currentText = "";
    if (input && input.style.display !== "none") {
      currentText = input.value;
    } else if (isDescriptionMode) {
      currentText =
        globalWin.OnlineProfileTextDesc || (targetChar?.Description ?? "");
    } else {
      currentText =
        globalWin.OnlineProfileTextOwnersNotes ||
        (targetChar?.Ownership?.Notes ?? targetChar?.OwnerRules ?? "");
    }

    const targetMemberNumber = targetChar?.MemberNumber ?? null;
    const isCurrentlyNormalized =
      profileCache.memberNumber === targetMemberNumber &&
      profileCache.rawText !== null;

    if (!isCurrentlyNormalized) {
      profileCache.memberNumber = targetMemberNumber;
      profileCache.rawText = currentText;
      currentText = this.normalizeProfileText(currentText);
    } else {
      if (profileCache.rawText !== null) {
        currentText = profileCache.rawText;
      }
      profileCache.memberNumber = null;
      profileCache.rawText = null;
    }

    if (input) {
      const isReadOnly = input.hasAttribute("readonly");
      if (isReadOnly) input.removeAttribute("readonly");

      input.value = currentText;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));

      if (isReadOnly) input.setAttribute("readonly", "readonly");
    }

    if (wceRichDiv) {
      wceRichDiv.textContent = currentText;
    }

    if (isDescriptionMode) {
      globalWin.OnlineProfileTextDesc = currentText;
      if (targetChar) targetChar.Description = currentText;
    } else {
      globalWin.OnlineProfileTextOwnersNotes = currentText;
      if (targetChar) {
        if (targetChar.Ownership) {
          targetChar.Ownership.Notes = currentText;
        }
        targetChar.OwnerRules = currentText;
      }
    }

    const btn = document.getElementById(PROFILE_NORMALIZE_BTN_ID);
    if (btn) {
      const nowNormalized =
        profileCache.memberNumber === targetMemberNumber &&
        profileCache.rawText !== null;
      this.updateProfileNormalizeButtonStyle(btn, nowNormalized);
    }
  }

  /**
   * Syncs the visual active/hover styling and ARIA state of the profile normalization button.
   *
   * @private
   * @param {HTMLElement} btn - The button element.
   * @param {boolean} isNormalized - Whether profile normalization is active.
   * @param {boolean} [isHovered=false] - Whether the pointer is hovering over the button.
   */
  private updateProfileNormalizeButtonStyle(
    btn: HTMLElement,
    isNormalized: boolean,
    isHovered: boolean = false,
  ): void {
    btn.setAttribute("aria-checked", isNormalized ? "true" : "false");
    btn.style.backgroundColor = isNormalized ? "#2e1a1a" : "#1e1e24";
    btn.style.borderColor = isHovered || isNormalized ? "#ff4444" : "#444444";
  }

  /**
   * Positions the profile normalization button at its original canvas coordinates using BC's layout helper.
   *
   * @private
   */
  private positionProfileNormalizeButton(): void {
    const globalWin = window;
    const btn = document.getElementById(PROFILE_NORMALIZE_BTN_ID);
    if (!btn) return;
    if (typeof globalWin.ElementPositionFixed === "function") {
      globalWin.ElementPositionFixed(
        PROFILE_NORMALIZE_BTN_ID,
        PROFILE_NORMALIZE_BTN.x,
        PROFILE_NORMALIZE_BTN.y,
        PROFILE_NORMALIZE_BTN.width,
        PROFILE_NORMALIZE_BTN.height,
      );
    }
  }

  /**
   * Syncs visibility of the profile normalization button with WCE Personal Notes state.
   *
   * @private
   */
  private syncProfileNormalizeButtonVisibility(btn: HTMLElement): void {
    const isHidden = this.isWceNotesActive();
    btn.hidden = isHidden;
    btn.style.display = isHidden ? "none" : "inline-flex";
  }

  /**
   * Mounts the clickable DOM font normalization button at the original left-header slot
   * with the CRABS logo and original dark/red styling.
   *
   * @private
   * @param {{ memberNumber: number | null; rawText: string | null }} profileCache - Active profile cache.
   * @returns {void}
   */
  private mountProfileNormalizeButton(profileCache: {
    memberNumber: number | null;
    rawText: string | null;
  }): void {
    const globalWin = window;
    if (!document.body) return;

    document.getElementById(PROFILE_NORMALIZE_BTN_ID)?.remove();

    const targetMemberNumber =
      globalWin.InformationSheetSelection?.MemberNumber ?? null;
    const isNormalized =
      profileCache.memberNumber === targetMemberNumber &&
      profileCache.rawText !== null;

    const btn = document.createElement("button");
    btn.id = PROFILE_NORMALIZE_BTN_ID;
    btn.type = "button";
    btn.title = this.t("profile.toggle_tooltip");
    btn.setAttribute("role", "checkbox");

    Object.assign(btn.style, {
      position: "fixed",
      zIndex: "100",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "6px",
      padding: "0 8px",
      boxSizing: "border-box",
      borderRadius: "10px",
      border: "2px solid #444444",
      backgroundColor: "#1e1e24",
      color: "#e0e0e0",
      font: "bold 22px sans-serif",
      cursor: "pointer",
      userSelect: "none",
    });

    const logoSrc = this.getProfileLogoSrc();
    if (logoSrc) {
      const img = document.createElement("img");
      img.src = logoSrc;
      img.alt = "CRABS";
      Object.assign(img.style, {
        width: "30px",
        height: "30px",
        objectFit: "contain",
        pointerEvents: "none",
        flexShrink: "0",
      });
      btn.appendChild(img);
    }

    const label = document.createElement("span");
    label.textContent = "Aa";
    Object.assign(label.style, {
      pointerEvents: "none",
      lineHeight: "1",
    });
    btn.appendChild(label);

    this.updateProfileNormalizeButtonStyle(btn, isNormalized, false);

    btn.addEventListener("mouseenter", () => {
      const active = btn.getAttribute("aria-checked") === "true";
      this.updateProfileNormalizeButtonStyle(btn, active, true);
    });
    btn.addEventListener("mouseleave", () => {
      const active = btn.getAttribute("aria-checked") === "true";
      this.updateProfileNormalizeButtonStyle(btn, active, false);
    });
    btn.addEventListener("click", () => {
      this.toggleProfileNormalization(profileCache);
    });

    document.body.appendChild(btn);
    this.positionProfileNormalizeButton();
    this.syncProfileNormalizeButtonVisibility(btn);
  }

  /**
   * Determines whether an incoming `ServerAccountBeep` payload originated from an actual
   * friend on `Player.FriendList` rather than a mod, system void beep, or non-friend.
   *
   * @param {unknown} data - Payload passed to `ServerAccountBeep`.
   * @returns {boolean} `true` if the beep should be delivered; `false` if it should be blocked.
   */
  public static shouldAllowAccountBeep(data: unknown): boolean {
    if (!data || typeof data !== "object") return false;
    const payload = data as {
      MemberNumber?: unknown;
      BeepType?: unknown;
    };

    const memberNumber = payload.MemberNumber;
    if (
      typeof memberNumber !== "number" ||
      !Number.isInteger(memberNumber) ||
      memberNumber <= 0
    ) {
      return false;
    }

    const beepType = payload.BeepType;
    if (
      beepType !== undefined &&
      beepType !== null &&
      beepType !== "" &&
      beepType !== "Leash"
    ) {
      return false;
    }

    const playerObj =
      (window as unknown as { Player?: { FriendList?: unknown } }).Player ??
      (typeof Player !== "undefined" ? Player : undefined);
    const friendList = playerObj?.FriendList;
    return Array.isArray(friendList) && friendList.includes(memberNumber);
  }

  /**
   * Removes any entries from `FriendListBeepLog` whose sender is not an allowed friend.
   *
   * @returns {void}
   */
  public static pruneDisallowedBeepLogs(): void {
    const win = window as unknown as {
      FriendListBeepLog?: Array<{ MemberNumber?: unknown }>;
    };
    const log = win.FriendListBeepLog;
    if (!Array.isArray(log) || log.length === 0) return;
    for (let i = log.length - 1; i >= 0; i--) {
      if (
        !Orchestrator.shouldAllowAccountBeep({
          MemberNumber: log[i]?.MemberNumber,
          BeepType: "",
        })
      ) {
        log.splice(i, 1);
      }
    }
  }

  /**
   * Registers all core game engine hooks via ModSDK's safeHook API.
   *
   * @private
   * @returns {void}
   */
  private initHooks(): void {
    // Cache object bound to the active character's MemberNumber to prevent cross-profile text bleeding
    let profileCache: { memberNumber: number | null; rawText: string | null } =
      {
        memberNumber: null,
        rawText: null,
      };

    // --- SafeHook for ChatRoomExit ---
    const globalWin = window;
    if (typeof globalWin.ChatRoomExit !== "function") {
      globalWin.ChatRoomExit = function () {};
    }

    // --- SafeHook for ServerAccountBeep & ServerShowBeep (opt-in non-friend & mod beep filter) ---
    if (typeof globalWin.ServerAccountBeep !== "function") {
      globalWin.ServerAccountBeep = function () {};
    }

    this.safeHook("ServerAccountBeep", 10000, (args, next) => {
      if (
        Settings.instance?.data?.filterNonFriendBeeps &&
        !Orchestrator.shouldAllowAccountBeep(args[0])
      ) {
        return;
      }
      return next(args);
    });

    if (typeof globalWin.ServerShowBeep !== "function") {
      globalWin.ServerShowBeep = function () {};
    }

    this.safeHook("ServerShowBeep", 10000, (args, next) => {
      if (Settings.instance?.data?.filterNonFriendBeeps) {
        const options = args[2] as { memberNumber?: unknown } | undefined;
        if (
          options &&
          typeof options === "object" &&
          options.memberNumber !== undefined &&
          !Orchestrator.shouldAllowAccountBeep({
            MemberNumber: options.memberNumber,
            BeepType: "",
          })
        ) {
          if (typeof queueMicrotask === "function") {
            queueMicrotask(() => Orchestrator.pruneDisallowedBeepLogs());
          }
          return;
        }
      }
      return next(args);
    });

    if (typeof globalWin.ChatRoomAppendChat !== "function") {
      globalWin.ChatRoomAppendChat = function () {};
    }

    this.safeHook("ChatRoomAppendChat", 10000, (args, next) => {
      if (Settings.instance?.data?.filterNonFriendBeeps) {
        const el = args[0] as HTMLElement | undefined;
        if (el && el.classList?.contains("ChatMessageBeep")) {
          const senderNum = Number(el.dataset?.sender);
          const targetNum = Number(el.dataset?.target);
          const playerNum = Number(
            (window as unknown as { Player?: { MemberNumber?: unknown } })
              .Player?.MemberNumber,
          );
          const isOwnOutgoingToFriend =
            Number.isInteger(playerNum) &&
            senderNum === playerNum &&
            targetNum !== senderNum &&
            Orchestrator.shouldAllowAccountBeep({
              MemberNumber: targetNum,
              BeepType: "",
            });
          const isAllowedIncoming = Orchestrator.shouldAllowAccountBeep({
            MemberNumber: senderNum,
            BeepType: "",
          });

          if (!isOwnOutgoingToFriend && !isAllowedIncoming) {
            if (typeof queueMicrotask === "function") {
              queueMicrotask(() => Orchestrator.pruneDisallowedBeepLogs());
            }
            return;
          }
        }
      }
      return next(args);
    });

    this.safeHook("ChatRoomExit", 10, (args, next) => {
      // Clear room and view state on exit so the next room entry will trigger the banner
      this.crabsLastRoomID = null;
      this.crabsLastViewIsMap = null;
      this.crabsLastLocationBlocked = null;
      const result = next(args);
      Drawer.updateVisibility();
      return result;
    });

    // Runs at Priority -10000 to guarantee it fires AFTER FUSAM/BCX but BEFORE the Base Game.
    this.safeHook(
      "ChatRoomRun",
      -10000,
      (args, next) => {
        try {
          if (typeof ChatRoomData !== "undefined" && ChatRoomData) {
            if (!ChatRoomData.Custom) {
              ChatRoomData.Custom = { SizeMode: 0 };
            } else if (typeof ChatRoomData.Custom.SizeMode === "undefined") {
              ChatRoomData.Custom.SizeMode = 0;
            }
          }
        } catch (e) {}

        return next(args);
      },
    );

    // Auto-stow Drawer on Chat message submission unless typing a mod command
    this.safeHook("ChatRoomSendChat", 10, (args, next) => {
      const chatInput = document.getElementById(
        "InputChat",
      ) as HTMLTextAreaElement;
      const message = chatInput?.value?.toLowerCase().trim() || "";
      const result = next(args);

      if (Settings.instance?.data?.closeDrawerOnChat) {
        if (!message.startsWith("/roster") && !message.startsWith("/crabs")) {
          Drawer.close();
        }
      }
      return result;
    });

    // Hook translation event (do not respawn the banner here)
    this.safeHook(
      "TranslationLoad",
      10,
      (args, next) => {
        return next(args);
      },
    );

    this.safeHook("ChatRoomSync", 10, (args, next) => {
      const result = next(args);

      const globalWin = window;
      let isMapView = false;
      if (typeof globalWin.ChatRoomIsViewActive === "function") {
        isMapView = globalWin.ChatRoomIsViewActive("Map");
      } else if (globalWin.ChatRoomViews && globalWin.ChatRoomActiveView) {
        isMapView =
          globalWin.ChatRoomActiveView === globalWin.ChatRoomViews["Map"];
      }

      this.checkMapLocationBlockNotice(isMapView);
      return result;
    });

    // Handle Room Joins, UI Recovery, and View Transitions globally
    this.safeHook("ChatRoomUpdateDisplay", 10, (args, next) => {
      const result = next(args);

      const inChatRoom =
        typeof ChatRoomData !== "undefined" &&
        ChatRoomData !== null &&
        (typeof CurrentScreen === "undefined" || CurrentScreen === "ChatRoom");

      if (inChatRoom) {
        const currentID = ChatRoomData.ID ?? ChatRoomData.Name;
        const globalWin = window;

        // Reliably determine if the map is the active view object via BC's native data structures
        let isMapView = false;
        if (typeof globalWin.ChatRoomIsViewActive === "function") {
          isMapView = globalWin.ChatRoomIsViewActive("Map");
        } else if (globalWin.ChatRoomViews && globalWin.ChatRoomActiveView) {
          isMapView =
            globalWin.ChatRoomActiveView === globalWin.ChatRoomViews["Map"];
        }

        // 1. Initial Room Join Logic
        if (currentID && this.crabsLastRoomID === null) {
          this.crabsLastRoomID = currentID;
          this.crabsLastViewIsMap = isMapView;
          Drawer.updateVisibility();
          Settings.instance?.syncGameState();

          if (Settings.instance?.data?.showBanner) {
            this.drawbanner();
          }

          // Check if room was joined directly in map view
          this.checkMapLocationBlockNotice(isMapView);
        }
        // 2. Mid-Session View Transition Logic (No longer re-creates banner; Banner.ts updates in-place)
        else if (
          this.crabsLastViewIsMap !== null &&
          this.crabsLastViewIsMap !== isMapView
        ) {
          this.crabsLastViewIsMap = isMapView;
          this.checkMapLocationBlockNotice(isMapView);
        }

        // Returned from Wardrobe/Profile checks
        const isFocused = window.CurrentCharacter !== null;
        const drawerElement = document.getElementById("crabs-drawer");

        if (
          !isFocused &&
          drawerElement &&
          drawerElement.style.display === "none" &&
          !Settings.instance?.data?.enableDrawer
        ) {
          Drawer.updateVisibility();
        }
      } else {
        // Reset state completely if we exit a chat room context
        this.crabsLastViewIsMap = null;
      }

      return result;
    });

    // Auto-stow Drawer on Screen Change
    this.safeHook("CommonSetScreen", 0, (args, next) => {
      const result = next(args);
      Drawer.updateVisibility();
      return result;
    });

    // Auto-stow Drawer on Character Focus
    this.safeHook("ChatRoomFocusCharacter", 0, (args, next) => {
      const result = next(args);
      Drawer.updateVisibility();
      return result;
    });

    // Recover Drawer on Dialog Leave
    this.safeHook("DialogLeave", 0, (args, next) => {
      const result = next(args);
      Drawer.updateVisibility();
      return result;
    });

    // 1. Mount DOM normalization button into OnlineProfile's menubar on load
    this.safeHook("OnlineProfileLoad", 10, (args, next) => {
      const result = next(args);
      if (result && typeof result.then === "function") {
        return result.then((resolved: any) => {
          this.mountProfileNormalizeButton(profileCache);
          return resolved;
        });
      }
      this.mountProfileNormalizeButton(profileCache);
      return result;
    });

    // 2. Keep button positioned on resize
    this.safeHook("OnlineProfileResize", 10, (args, next) => {
      const result = next(args);
      this.positionProfileNormalizeButton();
      return result;
    });

    // 3. Keep button visibility synced with WCE Personal Notes toggle
    this.safeHook("OnlineProfileRun", 10, (args, next) => {
      const result = next(args);
      const btn = document.getElementById(PROFILE_NORMALIZE_BTN_ID);
      if (btn) {
        this.syncProfileNormalizeButtonVisibility(btn);
      }
      return result;
    });

    // 3. Reset state and remove DOM button on profile unload
    this.safeHook("OnlineProfileUnload", 10, (args, next) => {
      profileCache.memberNumber = null;
      profileCache.rawText = null;
      document.getElementById(PROFILE_NORMALIZE_BTN_ID)?.remove();
      return next(args);
    });
  }

  /**
   * Dispatches banner mounting to the Banner module.
   *
   * @public
   * @param {boolean} [onlyIfPresent=false] - If true, aborts redraw if an existing banner element is not mounted.
   * @returns {boolean} True if the banner was processed and dispatched, false otherwise.
   */
  public drawbanner(onlyIfPresent: boolean = false): boolean {
    if (typeof Player === "undefined" || Player.LastChatRoom === null) {
      return false;
    }

    const existing = document.getElementById("CRABS_Banner");

    if (onlyIfPresent && !existing) {
      return false;
    }

    if (existing) {
      existing.remove();
    }

    this.bannerModule.drawBanner();
    return true;
  }
}
