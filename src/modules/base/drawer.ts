/**
 * CRABS Drawer Module
 *
 * This module implements the sliding drawer interface for the CRABS mod.
 * It provides:
 * - A persistent UI container for the roster and help screens
 * - Automatic visibility management based on game state
 * - Integration with the game's chat log dimensions
 * - Event handling for navigation and interaction
 * - Event-driven rendering via a decentralized registration model
 *
 * Hardened against runtime delegate exceptions, null DOM queries,
 * and unsafe global variable scoping.
 */

import { CRABS_Base, PerformanceLevel } from "./base";
import { Notification } from "../notifications/notifications";
import { translate } from "./localization";
import { registerKeybind } from "./keybinds";
import { Assets } from "./assets";
import { ModSDKModAPI } from "bondage-club-mod-sdk";
import "./templates/drawer.css";
import drawertemplate from "./templates/drawer.html";
import type {
  DrawerPage,
  DrawerViewDefinition,
  DrawerStateDelegate,
  DrawerUIInjector,
} from "./types";

export type {
  DrawerPage,
  DrawerViewDefinition,
  DrawerStateDelegate,
  DrawerUIInjector,
};

/**
 * Class representing the side drawer UI.
 * Manages the sliding panel container and dispatches views via registered providers.
 * Implements a Singleton pattern for global access via static methods.
 * @extends CRABS_Base
 */
export class Drawer extends CRABS_Base {
  /** Singleton instance of the Drawer. */
  private static _instance: Drawer | null = null;
  /** Current visual state of the drawer. */
  private isOpen: boolean = false;
  /** The primary DOM element containing the drawer. */
  private instance: HTMLElement | null = null;

  /** Registered views mapped by page ID. */
  private static registeredViews = new Map<DrawerPage, DrawerViewDefinition>();
  /** Registered auxiliary UI injectors (e.g. WhisperPlus). */
  private static registeredInjectors = new Set<DrawerUIInjector>();
  /** Registered state delegate (e.g. Roster). */
  private static stateDelegate: DrawerStateDelegate | null = null;

  /** Observer to keep the drawer aligned with the chat log resizing. */
  private resizeObserver: ResizeObserver | null = null;
  /** Tracks active page view inside the drawer. Defaults to "roster". */
  private activePage: DrawerPage = "roster";
  /** Whether the Music tab header button should be visible (only when room music is playing). */
  private static musicButtonVisible: boolean = false;

  /** Counter used to throttle frame updates based on performance tier. */
  private updateTick: number = 0;
  /** Tracks the previous key inventory bitstring to detect pickups/drops immediately. */
  private lastKnownKeys: string = "";
  /** Tracks whether the map was active on the previous update cycle. */
  private wasMapActive: boolean = false;
  /** Cached reference to the tab element to prevent DOM queries in the render loop. */
  private tabElement: HTMLElement | null = null;
  /** Cached reference to the chat log element. */
  private chatLogElement: HTMLElement | null = null;
  /** Tracks the last known performance state to trigger visual swaps. */
  private lastPerfLevel: PerformanceLevel = PerformanceLevel.NORMAL;

  /**
   * Initializes the Drawer module and sets up the Singleton instance.
   *
   * @param {ModSDKModAPI} CRABS - The ModSDK API instance.
   */
  constructor(CRABS: ModSDKModAPI) {
    super(CRABS, "drawer");
    Drawer._instance = this;

    registerKeybind(
      "crabs_drawer_toggle",
      this.t("drawer.keybinds.toggle_name"),
      this.t("drawer.keybinds.toggle_desc"),
      "KeyD",
      () => {
        this.toggle();
        return true;
      },
    );

    this.init();
  }

  // ─────────────────────────────────────────────────────────────
  // Registration API (One-way Consumer Pattern)
  // ─────────────────────────────────────────────────────────────

  public static registerView(viewDef: DrawerViewDefinition): void {
    Drawer.registeredViews.set(viewDef.id, viewDef);
  }

  public static registerUIInjector(injector: DrawerUIInjector): void {
    Drawer.registeredInjectors.add(injector);
  }

  public static registerStateDelegate(delegate: DrawerStateDelegate): void {
    Drawer.stateDelegate = delegate;
  }

  // ─────────────────────────────────────────────────────────────
  // Static Control Facades
  // ─────────────────────────────────────────────────────────────

  public static toggle(page?: DrawerPage): void {
    Drawer._instance?.toggle(page);
  }

  public static open(page?: DrawerPage): void {
    Drawer.updateVisibility();
    Drawer._instance?.open(page);
  }

  public static close(): void {
    Drawer._instance?.close();
  }

  public static updateVisibility(): void {
    Drawer._instance?.updateVisibility();
  }

  public static refresh(): void {
    Drawer._instance?.refresh();
  }

  public static isShowingHelp(): boolean {
    return Drawer._instance?.activePage === "help";
  }

  public static setShowingHelp(value: boolean): void {
    if (Drawer._instance) {
      Drawer._instance.activePage = value ? "help" : "roster";
    }
  }

  public static isShowingKeys(): boolean {
    return Drawer._instance?.activePage === "keys";
  }

  public static setShowingKeys(value: boolean): void {
    if (Drawer._instance) {
      Drawer._instance.activePage = value ? "keys" : "roster";
    }
  }

  public static isShowingHistory(): boolean {
    return Drawer._instance?.activePage === "history";
  }

  public static setShowingHistory(value: boolean): void {
    if (Drawer._instance) {
      Drawer._instance.activePage = value ? "history" : "roster";
    }
  }

  public static isShowingMusic(): boolean {
    return Drawer._instance?.activePage === "music";
  }

  public static setShowingMusic(value: boolean): void {
    if (Drawer._instance) {
      if (!value && Drawer._instance.activePage === "music") {
        Drawer.registeredViews.get("music")?.onDeactivate?.();
      }
      Drawer._instance.activePage = value ? "music" : "roster";
    }
  }

  public static setMusicButtonVisible(visible: boolean): void {
    Drawer.musicButtonVisible = visible;
    const icon = Drawer._instance?.instance?.querySelector(
      ".CRABS_Drawer_Music_Icon",
    ) as HTMLElement | null;
    if (icon) {
      icon.setAttribute("data-visible", visible ? "true" : "false");
    }
  }

  public static RaveTab(): void {
    Drawer._instance?.RaveTab();
  }

  private static settingsBridge: {
    getCompactDrawer: () => boolean;
    setCompactDrawer: (compact: boolean) => void;
    getThinDrawer: () => boolean;
    setThinDrawer: (thin: boolean) => void;
  } | null = null;

  public static registerSettingsBridge(bridge: {
    getCompactDrawer: () => boolean;
    setCompactDrawer: (compact: boolean) => void;
    getThinDrawer: () => boolean;
    setThinDrawer: (thin: boolean) => void;
  }): void {
    Drawer.settingsBridge = bridge;
  }

  private static readonly DOCK_STORAGE_KEY = "CRABS_DrawerDockState";
  private static readonly CTX_MENU_ID = "CRABS_drawer_ctx_menu";

  private dockMode: "right" | "left" | "floating" = "right";
  private floatWidth: "full" | "thin" = "full";
  private compactHeight: boolean | null = null;
  private floatX: number | null = null;
  private floatY: number | null = null;
  private suppressNextTabClick: boolean = false;
  private boundCtxCloseHandler: ((e: MouseEvent) => void) | null = null;

  private lastRect = {
    top: -1,
    width: -1,
    height: -1,
    right: -1,
    compact: false,
    dockMode: "right" as "right" | "left" | "floating",
  };

  private getLayoutIconKey(): string {
    const layout = Drawer.stateDelegate?.layoutMode
      ? Drawer.stateDelegate.layoutMode()
      : "layout-grid";
    switch (layout) {
      case "layout-mobile-stack":
        return "menu_rows";
      case "layout-compact":
        return "menu_rows_compressed";
      case "layout-grid":
      default:
        return "menu_cards";
    }
  }

  public RaveTab(): void {
    if (!this.instance) return;
    const tab = this.instance.querySelector("#drawer-tab") as HTMLElement;
    if (!tab) return;

    tab.innerHTML = Assets.printimage({ key: "rave" });
    tab.setAttribute("data-mode", "rave");

    setTimeout(() => {
      if (!tab) return;
      tab.removeAttribute("data-mode");

      const isLow =
        CRABS_Base.currentPerformanceLevel !== PerformanceLevel.NORMAL;
      this.optimizeVisuals(isLow);
    }, 10000);
  }

  private init(): void {
    this.loadDockState();
    if (document.body) {
      this.setupElement();
    } else {
      document.addEventListener("DOMContentLoaded", () => this.setupElement());
    }

    window.addEventListener("resize", () => {
      if (this.dockMode === "floating") {
        this.syncFloatingLayout();
      }
    });

    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") {
          const globalWindow = window;
          const currentChar = globalWindow.CurrentCharacter;
          const dialogLeaveFunc = globalWindow.DialogLeave;

          if (currentChar !== null && typeof dialogLeaveFunc === "function") {
            dialogLeaveFunc();
            if (this.isOpen) {
              this.close();
            }
          } else if (this.isOpen) {
            this.close();
          }
        }
      },
      true,
    );

    this.setupDynamicUpdates();
  }

  private getSetting<T>(key: string, defaultValue: T): T {
    const globalWindow = window;
    const settingsInstanceData = (globalWindow.CRABS as any)?.Settings?.instance
      ?.data;
    const val =
      globalWindow.CRABS_Settings?.[key] ??
      settingsInstanceData?.[key] ??
      (globalWindow.CRABS as any)?.Settings?.[key];
    return val !== undefined ? val : defaultValue;
  }

  private optimizeVisuals(lowPerformance: boolean): void {
    if (!this.instance || !this.tabElement) return;

    const currentMode = this.tabElement.getAttribute("data-mode");
    if (currentMode === "rave") return;

    const animatedLogo = this.getSetting<boolean>("animatedCrabsLogo", true);
    const targetMode = !lowPerformance && animatedLogo ? "animated" : "static";

    if (currentMode !== targetMode) {
      const iconKey = targetMode === "animated" ? "animated_logo" : "logo";
      this.tabElement.innerHTML = Assets.printimage({ key: iconKey });
      this.tabElement.setAttribute("data-mode", targetMode);
    }

    const rootElement = this.instance;
    if (lowPerformance && !rootElement.classList.contains("CRABS_perf_low")) {
      rootElement.classList.add("CRABS_perf_low");
      document.documentElement.style.setProperty("--crabs-blur", "3px");
    } else if (
      !lowPerformance &&
      rootElement.classList.contains("CRABS_perf_low")
    ) {
      rootElement.classList.remove("CRABS_perf_low");
      document.documentElement.style.setProperty("--crabs-blur", "10px");
    }
  }

  private setupDynamicUpdates(): void {
    this.safeHook(
      "TranslationLoad",
      12,
      (args, next) => {
        const result = next(args);
        if (this.instance) {
          this.refresh();
        }
        return result;
      },
    );

    this.safeHook(
      "ChatRoomRun",
      15,
      (functionArguments, next) => {
        const result = next(functionArguments);

        const currentPerf = CRABS_Base.currentPerformanceLevel;
        const isLowPerformance = currentPerf !== PerformanceLevel.NORMAL;

        const animatedLogo = this.getSetting<boolean>(
          "animatedCrabsLogo",
          true,
        );
        const expectedMode =
          !isLowPerformance && animatedLogo ? "animated" : "static";
        const actualMode = this.tabElement?.getAttribute("data-mode");

        if (
          this.lastPerfLevel !== currentPerf ||
          (actualMode !== "rave" && actualMode !== expectedMode)
        ) {
          this.optimizeVisuals(isLowPerformance);
          this.lastPerfLevel = currentPerf;
        }

        let threshold = 5;
        if (currentPerf === PerformanceLevel.LOW) {
          threshold = 30;
        } else if (currentPerf === PerformanceLevel.CRITICAL) {
          threshold = 120;
        }

        this.updateTick++;
        if (this.updateTick >= threshold) {
          this.updateTick = 0;

          this.updateVisibility();

          let isMapActive = false;
          try {
            isMapActive = Boolean(this.isMap());
          } catch {
            isMapActive = false;
          }

          if (this.wasMapActive && !isMapActive) {
            if (this.activePage === "keys") {
              this.activePage = "roster";
              this.refresh();
            }
          }
          this.wasMapActive = isMapActive;

          if (
            this.isOpen &&
            isMapActive &&
            this.activePage !== "help" &&
            this.activePage !== "history" &&
            this.activePage !== "music"
          ) {
            try {
              const currentKeys = Drawer.stateDelegate?.getKeyStateString
                ? Drawer.stateDelegate.getKeyStateString()
                : "";
              if (currentKeys && this.lastKnownKeys !== currentKeys) {
                this.lastKnownKeys = currentKeys;

                if (this.activePage === "keys") {
                  this.refresh();
                } else if (this.instance && Drawer.stateDelegate?.updateUI) {
                  Drawer.stateDelegate.updateUI(this.instance);
                }
              }
            } catch (delegateErr) {
              console.error(
                "[CRABS Drawer] Error polling key state from delegate:",
                delegateErr,
              );
            }
          }

          if (this.isOpen && this.activePage !== "help" && this.activePage !== "music") {
            try {
              if (
                Drawer.stateDelegate?.isDirty &&
                Drawer.stateDelegate.isDirty()
              ) {
                if (
                  this.activePage === "history" ||
                  this.activePage === "keys"
                ) {
                  this.refresh();
                } else {
                  const rosterRoot = this.instance?.querySelector(
                    ".CRABS_roster_center_table",
                  ) as HTMLElement;

                  if (rosterRoot && Drawer.stateDelegate?.updateUI) {
                    Drawer.stateDelegate.updateUI(this.instance!);
                  } else {
                    this.refresh();
                  }
                }

                Drawer.stateDelegate?.clearDirty?.();
              }
            } catch (dirtyErr) {
              console.error(
                "[CRABS Drawer] Error processing drawer dirty update:",
                dirtyErr,
              );
            }
          }
        }
        return result;
      },
    );
  }

  private setupElement(): void {
    if (this.instance) return;

    try {
      const globalWindow = window;
      const chatRoomData = globalWindow.ChatRoomData;

      const roomName =
        chatRoomData?.Name || this.t("drawer.header.title_default");
      const title = `${roomName}`;

      const animatedLogo = this.getSetting<boolean>("animatedCrabsLogo", true);
      const logoKey = animatedLogo ? "animated_logo" : "static_logo";

      const templateVars = {
        Help: Assets.printimage({
          key: "help",
          css_class_override: "CRABS_Drawer_Help_Icon",
        }),
        Settings: Assets.printimage({
          key: "settings",
          css_class_override: "CRABS_Drawer_Settings_Icon",
        }),
        Layout: Assets.printimage({
          key: this.getLayoutIconKey() as any,
          css_class_override: "CRABS_Drawer_Layout_Icon",
        }),
        History: Assets.printimage({
          key: "history" as any,
          css_class_override: "CRABS_Drawer_History_Icon",
        }),
        Music: `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" title="Room Music Player" aria-label="Room Music Player"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
        TabIcon: Assets.printimage({
          key: logoKey,
        }),
        SortIcon: Assets.printimage({
          key: "sort",
          tooltip_override: false,
          css_class_override: "CRABS_Drawer_Sort_Icon",
        }),
        TitleBar: title,
        Close: Assets.printimage({
          key: "close",
          css_class_override: "CRABS_Drawer_Close_Icon",
        }),
      };

      const html = this.template(drawertemplate, templateVars, false);
      const container = document.createElement("div");
      container.innerHTML = html;
      const element = container.firstElementChild as HTMLElement;

      if (element) {
        element.classList.add("drawer-closed");
        document.body.appendChild(element);
        this.instance = element;

        this.tabElement = element.querySelector("#drawer-tab") as HTMLElement;
        this.chatLogElement = document.getElementById("TextAreaChatLog");

        this.bindEvents();
        Drawer.setMusicButtonVisible(Drawer.musicButtonVisible);
        this.updateVisibility();
      }
    } catch (err) {
      console.error("[CRABS Drawer] FATAL: Failed to inject Drawer DOM:", err);
    }
  }

  private loadDockState(): void {
    try {
      const raw = localStorage.getItem(Drawer.DOCK_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        dockMode?: unknown;
        floatWidth?: unknown;
        compactHeight?: unknown;
        floatX?: unknown;
        floatY?: unknown;
      };
      if (
        parsed.dockMode === "right" ||
        parsed.dockMode === "left" ||
        parsed.dockMode === "floating"
      ) {
        this.dockMode = parsed.dockMode;
      }
      if (parsed.floatWidth === "full" || parsed.floatWidth === "thin") {
        this.floatWidth = parsed.floatWidth;
      }
      if (typeof parsed.compactHeight === "boolean") {
        this.compactHeight = parsed.compactHeight;
      }
      if (typeof parsed.floatX === "number" && Number.isFinite(parsed.floatX)) {
        this.floatX = parsed.floatX;
      }
      if (typeof parsed.floatY === "number" && Number.isFinite(parsed.floatY)) {
        this.floatY = parsed.floatY;
      }
    } catch {
      // Ignore corrupt dock state
    }
  }

  private saveDockState(): void {
    try {
      localStorage.setItem(
        Drawer.DOCK_STORAGE_KEY,
        JSON.stringify({
          dockMode: this.dockMode,
          floatWidth: this.floatWidth,
          compactHeight: this.compactHeight,
          floatX: this.floatX,
          floatY: this.floatY,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  private setDockMode(mode: "right" | "left" | "floating"): void {
    if (mode === "floating" && (this.floatX === null || this.floatY === null)) {
      const tabRect = this.tabElement?.getBoundingClientRect();
      this.floatX = tabRect ? tabRect.left : 24;
      this.floatY = tabRect
        ? tabRect.top
        : Math.max(16, window.innerHeight - 84);
    }
    this.dockMode = mode;
    this.lastRect.dockMode = mode;
    this.saveDockState();
    this.syncToChat(true);
  }

  private isThinWidth(): boolean {
    if (Drawer.settingsBridge) {
      return Drawer.settingsBridge.getThinDrawer();
    }
    const win = window as unknown as {
      CRABS_Settings?: Record<string, unknown>;
    };
    if (typeof win.CRABS_Settings?.thinDrawer === "boolean") {
      return win.CRABS_Settings.thinDrawer;
    }
    return this.floatWidth === "thin";
  }

  private setFloatWidth(width: "full" | "thin"): void {
    this.floatWidth = width;
    this.saveDockState();
    const isThin = width === "thin";
    const win = window as unknown as {
      CRABS_Settings?: Record<string, unknown>;
      CRABS?: { Roster?: { isDirty?: boolean } };
    };
    if (win.CRABS_Settings) {
      win.CRABS_Settings.thinDrawer = isThin;
    }
    Drawer.settingsBridge?.setThinDrawer(isThin);
    this.syncToChat(true);
    if (this.activePage === "roster" && this.isOpen) {
      if (win.CRABS?.Roster) {
        win.CRABS.Roster.isDirty = true;
      }
      this.refresh();
    }
  }

  private getCompactHeight(): boolean {
    if (Drawer.settingsBridge) {
      return Drawer.settingsBridge.getCompactDrawer();
    }
    const win = window as unknown as {
      CRABS_Settings?: Record<string, unknown>;
    };
    if (typeof win.CRABS_Settings?.compactDrawer === "boolean") {
      return win.CRABS_Settings.compactDrawer;
    }
    return this.compactHeight ?? true;
  }

  private setCompactHeight(compact: boolean): void {
    this.compactHeight = compact;
    this.saveDockState();
    const win = window as unknown as {
      CRABS_Settings?: Record<string, unknown>;
    };
    if (win.CRABS_Settings) {
      win.CRABS_Settings.compactDrawer = compact;
    }
    Drawer.settingsBridge?.setCompactDrawer(compact);
    this.syncToChat(true);
  }

  private closeDockContextMenu(): void {
    document.getElementById(Drawer.CTX_MENU_ID)?.remove();
    if (this.boundCtxCloseHandler) {
      document.removeEventListener("mousedown", this.boundCtxCloseHandler, true);
      this.boundCtxCloseHandler = null;
    }
  }

  private showDockContextMenu(clientX: number, clientY: number): void {
    this.closeDockContextMenu();

    const menu = document.createElement("div");
    menu.id = Drawer.CTX_MENU_ID;
    menu.className = "CRABS_drawer_ctx_menu";

    const addSectionItems = (
      items: Array<{
        label: string;
        active: boolean;
        onSelect: () => void;
      }>,
    ) => {
      for (const item of items) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `CRABS_drawer_ctx_item${item.active ? " active" : ""}`;

        const labelSpan = document.createElement("span");
        labelSpan.textContent = item.label;
        btn.appendChild(labelSpan);

        if (item.active) {
          const check = document.createElement("span");
          check.textContent = "✓";
          btn.appendChild(check);
        }

        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.closeDockContextMenu();
          item.onSelect();
        });
        menu.appendChild(btn);
      }
    };

    const addSeparator = () => {
      const sep = document.createElement("div");
      sep.className = "CRABS_drawer_ctx_sep";
      menu.appendChild(sep);
    };

    // Section 1: Dock / Undock Mode
    addSectionItems([
      {
        label: this.t("drawer.dock_menu.dock_right"),
        active: this.dockMode === "right",
        onSelect: () => this.setDockMode("right"),
      },
      {
        label: this.t("drawer.dock_menu.dock_left"),
        active: this.dockMode === "left",
        onSelect: () => this.setDockMode("left"),
      },
      {
        label: this.t("drawer.dock_menu.undock"),
        active: this.dockMode === "floating",
        onSelect: () => this.setDockMode("floating"),
      },
    ]);

    // Section 2: Height Mode
    addSeparator();
    const isCompact = this.getCompactHeight();
    addSectionItems([
      {
        label: this.t("drawer.dock_menu.full_height"),
        active: !isCompact,
        onSelect: () => this.setCompactHeight(false),
      },
      {
        label: this.t("drawer.dock_menu.compact_height"),
        active: isCompact,
        onSelect: () => this.setCompactHeight(true),
      },
    ]);

    // Section 3: Width Mode (all dock positions)
    addSeparator();
    const isThin = this.isThinWidth();
    addSectionItems([
      {
        label: this.t("drawer.dock_menu.full_width"),
        active: !isThin,
        onSelect: () => this.setFloatWidth("full"),
      },
      {
        label: this.t("drawer.dock_menu.thin_width"),
        active: isThin,
        onSelect: () => this.setFloatWidth("thin"),
      },
    ]);

    document.body.appendChild(menu);

    const rect = menu.getBoundingClientRect();
    const left = Math.max(
      8,
      Math.min(window.innerWidth - rect.width - 8, clientX),
    );
    const top = Math.max(
      8,
      Math.min(window.innerHeight - rect.height - 8, clientY),
    );
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;

    this.boundCtxCloseHandler = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target && !target.closest(`#${Drawer.CTX_MENU_ID}`)) {
        this.closeDockContextMenu();
      }
    };
    document.addEventListener("mousedown", this.boundCtxCloseHandler, true);
  }

  private syncFloatingLayout(): void {
    if (!this.instance || this.dockMode !== "floating") return;

    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const iconSize = 52;
    const margin = 8;

    const rawX = this.floatX ?? 24;
    const rawY = this.floatY ?? Math.max(16, vh - 84);
    const iconX = Math.max(margin, Math.min(vw - iconSize - margin, rawX));
    const iconY = Math.max(margin, Math.min(vh - iconSize - margin, rawY));
    this.floatX = iconX;
    this.floatY = iconY;

    if (this.tabElement) {
      this.tabElement.style.left = `${Math.round(iconX)}px`;
      this.tabElement.style.top = `${Math.round(iconY)}px`;
      this.tabElement.style.right = "auto";
    }

    const content = this.instance.querySelector(
      ".drawer-content",
    ) as HTMLElement | null;
    if (!content) return;

    const iconCenterX = iconX + iconSize / 2;
    const iconCenterY = iconY + iconSize / 2;
    const isLeftHalf = iconCenterX < vw / 2;

    if (!this.chatLogElement) {
      this.chatLogElement = document.getElementById("TextAreaChatLog");
    }
    const chatRect = this.chatLogElement?.getBoundingClientRect();
    const fullW =
      chatRect && chatRect.width >= 340
        ? chatRect.width
        : Math.min(640, vw - margin * 2);
    const isThin = this.isThinWidth();
    const baseW = isThin ? 480 : fullW;
    const panelW = Math.min(baseW, Math.max(280, vw - margin * 2));
    this.instance.classList.toggle("dock-thin", isThin);
    const compact = this.getCompactHeight();
    const targetH =
      chatRect && chatRect.height >= 320
        ? compact
          ? Math.round(chatRect.height * 0.77)
          : Math.round(chatRect.height)
        : compact
          ? Math.round(vh * 0.65)
          : Math.round(vh * 0.78);

    const gap = 8;
    const spaceAbove = iconY - margin - gap;
    const spaceBelow = vh - (iconY + iconSize) - margin - gap;
    const expandDown = spaceBelow >= spaceAbove;
    const availV = expandDown ? spaceBelow : spaceAbove;

    let panelLeft: number;
    let panelTop: number;
    let panelH: number;
    let originY: "top" | "bottom" = expandDown ? "top" : "bottom";
    const originX: "left" | "right" = isLeftHalf ? "left" : "right";

    if (availV >= 300) {
      // Enough room above or below: anchor corner to icon and expand away from screen edge
      panelH = Math.min(targetH, availV);
      panelLeft = isLeftHalf ? iconX : iconX + iconSize - panelW;
      panelLeft = Math.max(margin, Math.min(vw - panelW - margin, panelLeft));
      panelTop = expandDown ? iconY + iconSize + gap : iconY - panelH - gap;
    } else {
      // Icon is near vertical center: place panel beside the icon horizontally so it never overlaps
      const spaceRight = vw - (iconX + iconSize) - margin - gap;
      const spaceLeft = iconX - margin - gap;
      const placeRight = spaceRight >= spaceLeft;
      const sideW = Math.min(panelW, Math.max(260, placeRight ? spaceRight : spaceLeft));
      panelLeft = placeRight ? iconX + iconSize + gap : iconX - sideW - gap;
      panelLeft = Math.max(margin, Math.min(vw - sideW - margin, panelLeft));
      panelH = Math.min(targetH, Math.max(260, vh - margin * 2));
      panelTop = Math.max(
        margin,
        Math.min(vh - panelH - margin, iconCenterY - panelH / 2),
      );
      originY = iconCenterY < vh / 2 ? "top" : "bottom";
      content.style.setProperty("--crabs-float-w", `${Math.round(sideW)}px`);
      content.style.setProperty("--crabs-float-h", `${Math.round(panelH)}px`);
      content.style.transformOrigin = `${originY} ${placeRight ? "left" : "right"}`;
      content.style.left = `${Math.round(panelLeft)}px`;
      content.style.top = `${Math.round(panelTop)}px`;
      return;
    }

    content.style.transformOrigin = `${originY} ${originX}`;
    content.style.left = `${Math.round(panelLeft)}px`;
    content.style.top = `${Math.round(panelTop)}px`;
    content.style.setProperty("--crabs-float-w", `${Math.round(panelW)}px`);
    content.style.setProperty("--crabs-float-h", `${Math.round(panelH)}px`);
    this.syncTitleVisibility();
  }

  /**
   * Hides `#drawer-title` when the header has too little horizontal space for a meaningful room name.
   */
  private syncTitleVisibility(): void {
    if (!this.instance) return;
    const header = this.instance.querySelector(
      ".CRABS_wrapper_header",
    ) as HTMLElement | null;
    const left = this.instance.querySelector(
      ".header-left-icons",
    ) as HTMLElement | null;
    const right = this.instance.querySelector(
      ".header-right-icons",
    ) as HTMLElement | null;
    const title = this.instance.querySelector(
      "#drawer-title",
    ) as HTMLElement | null;
    if (!header || !left || !right || !title) return;

    const headerW = header.clientWidth;
    if (headerW <= 0) return;

    const availableW = headerW - left.offsetWidth - right.offsetWidth - 28;
    title.style.display = availableW < 130 ? "none" : "";
  }

  private syncToChat(force: boolean = false): void {
    if (!this.instance) return;

    const isThin = this.isThinWidth();
    this.instance.classList.toggle("dock-left", this.dockMode === "left");
    this.instance.classList.toggle(
      "dock-floating",
      this.dockMode === "floating",
    );
    this.instance.classList.toggle("dock-thin", isThin);

    if (this.dockMode === "floating") {
      this.instance.style.top = "";
      this.instance.style.left = "";
      this.instance.style.right = "";
      this.instance.style.width = "";
      this.instance.style.height = "";
      this.syncFloatingLayout();
      return;
    }

    // Clear any floating inline styles when docked
    if (this.tabElement) {
      this.tabElement.style.left = "";
      this.tabElement.style.top = "";
      this.tabElement.style.right = "";
    }
    const content = this.instance.querySelector(
      ".drawer-content",
    ) as HTMLElement | null;
    if (content) {
      content.style.transformOrigin = "";
      content.style.left = "";
      content.style.top = "";
      content.style.removeProperty("--crabs-float-w");
      content.style.removeProperty("--crabs-float-h");
    }

    if (!this.chatLogElement) {
      this.chatLogElement = document.getElementById("TextAreaChatLog");
    }

    const chatLog = this.chatLogElement;
    if (!chatLog) return;

    const rect = chatLog.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return;
    }

    const rightOffset = document.documentElement.clientWidth - rect.right;
    const compact = this.getCompactHeight();
    const targetWidth = isThin ? Math.min(480, rect.width) : rect.width;

    if (
      force ||
      this.lastRect.top !== rect.top ||
      this.lastRect.width !== targetWidth ||
      this.lastRect.height !== rect.height ||
      this.lastRect.right !== rightOffset ||
      this.lastRect.compact !== compact ||
      this.lastRect.dockMode !== this.dockMode
    ) {
      this.instance.style.top = `${rect.top}px`;
      this.instance.style.width = `${targetWidth}px`;
      this.instance.style.height = compact
        ? `${rect.height * 0.77}px`
        : `${rect.height}px`;
      if (this.dockMode === "left") {
        this.instance.style.left = "0px";
        this.instance.style.right = "auto";
      } else {
        this.instance.style.left = "auto";
        this.instance.style.right = `${rightOffset}px`;
      }

      this.lastRect = {
        top: rect.top,
        width: targetWidth,
        height: rect.height,
        right: rightOffset,
        compact,
        dockMode: this.dockMode,
      };
    }

    this.syncTitleVisibility();
  }

  /**
   * Determines whether the drawer should be visible.
   * Strictly restricts display to the primary ChatRoom screen and hides it on
   * Wardrobe (Appearance), Room Admin, Settings, or when focusing another character.
   */
  public updateVisibility(): void {
    if (!this.instance) {
      this.setupElement();
      if (!this.instance) return;
    }

    const enableDrawer = this.getSetting<boolean>("enableDrawer", true);
    if (!enableDrawer) {
      this.closeDockContextMenu();
      this.instance.style.display = "none";
      this.close();
      return;
    }

    const globalWindow = window;
    const currentScreen = globalWindow.CurrentScreen;

    // Strict Screen Constraint: The drawer must ONLY exist on the main room screen (tile map or standard)
    const isStrictChatRoom = currentScreen === "ChatRoom";

    // Player Focus Check: Dialog with another character opens over the room
    const isFocused =
      globalWindow.CurrentCharacter !== null &&
      typeof globalWindow.CurrentCharacter !== "undefined";

    if (!isStrictChatRoom || isFocused) {
      this.closeDockContextMenu();
      this.instance.style.display = "none";
      this.close();

      if (this.resizeObserver) {
        this.resizeObserver.disconnect();
        this.resizeObserver = null;
      }
      return;
    }

    // We are on the active room screen without character focus
    this.instance.style.display = "flex";

    const tab = this.tabElement;
    if (tab) {
      const showTab = this.getSetting<boolean>("showDrawerTab", true);
      tab.style.display = showTab ? "flex" : "none";
    }

    this.syncToChat();

    if (!this.resizeObserver) {
      const chatLog =
        this.chatLogElement || document.getElementById("TextAreaChatLog");
      if (chatLog) {
        this.resizeObserver = new ResizeObserver(() => this.syncToChat());
        this.resizeObserver.observe(chatLog);
      }
    }
  }

  public refresh(): void {
    const content = this.instance?.querySelector("#CRABS_Drawer_Roster");
    const title = this.instance?.querySelector("#drawer-title") as HTMLElement;
    const header = this.instance?.querySelector(
      ".CRABS_wrapper_header",
    ) as HTMLElement;

    const helpIconContainer = this.instance?.querySelector(
      ".CRABS_Drawer_Help_Icon",
    ) as HTMLElement;
    const settingsIconContainer = this.instance?.querySelector(
      ".CRABS_Drawer_Settings_Icon",
    ) as HTMLElement;
    const layoutIcons = this.instance?.querySelectorAll(
      ".CRABS_Drawer_Layout_Icon",
    );
    const historyIconContainer = this.instance?.querySelector(
      ".CRABS_Drawer_History_Icon",
    ) as HTMLElement;
    const sortIconContainer = this.instance?.querySelector(
      "#CRABS_Drawer_Sort_Icon_Container",
    ) as HTMLElement;
    const closeIconContainer = this.instance?.querySelector(
      ".CRABS_Drawer_Close_Icon",
    ) as HTMLElement;
    const sortContainer = this.instance?.querySelector(
      "#CRABS_sort_container",
    ) as HTMLElement;
    const sortDropdown = this.instance?.querySelector(
      "#CRABS_sort_dropdown",
    ) as HTMLSelectElement;

    if (settingsIconContainer)
      settingsIconContainer.innerHTML = Assets.printimage({
        key: "settings",
        css_class_override: "CRABS_Drawer_Settings_Icon",
      });
    if (closeIconContainer)
      closeIconContainer.innerHTML = Assets.printimage({
        key: "close",
        css_class_override: "CRABS_Drawer_Close_Icon",
      });
    if (sortIconContainer)
      sortIconContainer.innerHTML = Assets.printimage({
        key: "sort",
        tooltip_override: false,
        css_class_override: "CRABS_Drawer_Sort_Icon",
      });
    if (historyIconContainer && this.activePage !== "history") {
      historyIconContainer.innerHTML = Assets.printimage({
        key: "history" as any,
        css_class_override: "CRABS_Drawer_History_Icon",
      });
    }

    if (sortDropdown) {
      const currentSort = sortDropdown.value || "natural";
      sortDropdown.innerHTML = `
        <option value="natural">${translate("roster.sort_options.natural")}</option>
        <option value="role">${translate("roster.sort_options.role")}</option>
        <option value="ds">${translate("roster.sort_options.ds")}</option>
        <option value="lovers">${translate("roster.sort_options.lovers")}</option>
        <option value="friends">${translate("roster.sort_options.friends")}</option>
        <option value="whitelist">${translate("roster.sort_options.whitelist")}</option>
        <option value="blacklist">${translate("roster.sort_options.blacklist")}</option>
      `;
      sortDropdown.value = currentSort;
    }

    const globalWin = window;
    const isRoomReady =
      Boolean(globalWin.ChatRoomData) ||
      (typeof globalWin.ServerPlayerIsInChatRoom === "function" &&
        globalWin.ServerPlayerIsInChatRoom()) ||
      Boolean(globalWin.Player?.LastChatRoom);

    if (content && isRoomReady) {
      header?.classList.toggle("help-active", this.activePage === "help");
      header?.classList.toggle("history-active", this.activePage === "history");
      header?.classList.toggle("keys-active", this.activePage === "keys");
      header?.classList.toggle("music-active", this.activePage === "music");

      const setLayoutVisible = (visible: boolean) => {
        layoutIcons?.forEach((el) => {
          const htmlEl = el as HTMLElement;
          if (visible) {
            htmlEl.style.setProperty("visibility", "visible", "important");
            htmlEl.style.setProperty("pointer-events", "auto", "important");
            htmlEl.removeAttribute("data-hidden");
          } else {
            htmlEl.style.setProperty("visibility", "hidden", "important");
            htmlEl.style.setProperty("pointer-events", "none", "important");
            htmlEl.setAttribute("data-hidden", "true");
          }
        });
      };

      const view = Drawer.registeredViews.get(this.activePage);

      if (view) {
        try {
          const computedTitle =
            typeof view.title === "function" ? view.title() : "";
          if (title && title.textContent !== computedTitle) {
            title.textContent = computedTitle;
          }

          if (helpIconContainer) {
            const iconKey = this.activePage === "help" ? "roster" : "help";
            helpIconContainer.innerHTML = Assets.printimage({
              key: iconKey,
              css_class_override: "CRABS_Drawer_Help_Icon",
            });
            helpIconContainer.setAttribute("data-icon", iconKey);
          }

          if (historyIconContainer) {
            historyIconContainer.setAttribute(
              "data-active",
              this.activePage === "history" ? "true" : "false",
            );
          }

          const musicIconContainer = this.instance?.querySelector(
            ".CRABS_Drawer_Music_Icon",
          ) as HTMLElement | null;
          if (musicIconContainer) {
            musicIconContainer.setAttribute(
              "data-visible",
              Drawer.musicButtonVisible ? "true" : "false",
            );
            musicIconContainer.setAttribute(
              "data-active",
              this.activePage === "music" ? "true" : "false",
            );
          }

          if (sortContainer) {
            sortContainer.style.setProperty(
              "display",
              view.showSort ? "flex" : "none",
              "important",
            );
          }

          setLayoutVisible(true);
          layoutIcons?.forEach((el) => {
            (el as HTMLElement).innerHTML = Assets.printimage({
              key: this.getLayoutIconKey() as any,
              tooltip_override: view.showLayout
                ? this.t("drawer.tooltips.layout")
                : undefined,
              css_class_override: "CRABS_Drawer_Layout_Icon",
            });
          });

          content.innerHTML =
            typeof view.render === "function" ? view.render() : "";

          if (this.instance && typeof view.onMount === "function") {
            view.onMount(this.instance);
          }
        } catch (viewErr) {
          console.error(
            `[CRABS Drawer] Error rendering drawer view '${this.activePage}':`,
            viewErr,
          );
          content.innerHTML = `<div style="padding: 16px; color: #ff6666;">Failed to load view.</div>`;
        }
      }

      if (this.instance) {
        for (const injector of Drawer.registeredInjectors) {
          try {
            injector(this.instance);
          } catch (injectorErr) {
            console.error(
              "[CRABS Drawer] Error executing drawer UI injector:",
              injectorErr,
            );
          }
        }
      }

      this.syncToChat();
    }
  }

  public override async openSettings(): Promise<void> {
    this.close();
    await super.openSettings();
  }

  private bindFloatingDrag(
    handleEl: HTMLElement,
    ignoreInteractiveChildren: boolean = false,
  ): void {
    handleEl.addEventListener("pointerdown", (e: PointerEvent) => {
      if (this.dockMode !== "floating") return;
      if (e.pointerType === "mouse" && e.button !== 0) return;

      if (ignoreInteractiveChildren) {
        const target = e.target as HTMLElement | null;
        if (
          target?.closest(
            "button, select, input, a, .CRABS_Drawer_Help_Icon, .CRABS_Drawer_Settings_Icon, .CRABS_Drawer_Layout_Icon, .CRABS_Drawer_History_Icon, .CRABS_Drawer_Music_Icon, .CRABS_Drawer_Close_Icon",
          )
        ) {
          return;
        }
      }

      const startX = e.clientX;
      const startY = e.clientY;
      const origX = this.floatX ?? 24;
      const origY = this.floatY ?? Math.max(16, window.innerHeight - 84);
      let moved = false;

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!moved && Math.hypot(dx, dy) > 6) {
          moved = true;
          this.closeDockContextMenu();
        }
        if (moved) {
          this.floatX = origX + dx;
          this.floatY = origY + dy;
          this.syncFloatingLayout();
        }
      };

      const onEnd = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onEnd);
        window.removeEventListener("pointercancel", onEnd);
        if (moved) {
          this.suppressNextTabClick = true;
          window.setTimeout(() => {
            this.suppressNextTabClick = false;
          }, 0);
          this.saveDockState();
        }
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onEnd);
      window.addEventListener("pointercancel", onEnd);
    });
  }

  private bindEvents(): void {
    if (!this.instance) return;

    const tab = this.instance.querySelector("#drawer-tab") as HTMLElement;
    if (tab) {
      tab.addEventListener("click", () => {
        if (this.suppressNextTabClick) {
          this.suppressNextTabClick = false;
          return;
        }
        if (!this.isOpen) this.refresh();
        this.toggle();
      });

      tab.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.showDockContextMenu(event.clientX, event.clientY);
      });

      this.bindFloatingDrag(tab);
    }

    const header = this.instance.querySelector(
      ".CRABS_wrapper_header",
    ) as HTMLElement | null;
    if (header) {
      this.bindFloatingDrag(header, true);
    }

    this.instance.addEventListener("click", (event) => {
      const target = event.target as HTMLElement;

      if (target.closest(".CRABS_Drawer_Help_Icon")) {
        this.activePage = this.activePage === "help" ? "roster" : "help";
        this.refresh();
      } else if (target.closest(".CRABS_Drawer_Settings_Icon")) {
        this.openSettings();
      } else if (target.closest(".CRABS_Drawer_History_Icon")) {
        this.activePage = this.activePage === "history" ? "roster" : "history";
        this.refresh();
      } else if (target.closest(".CRABS_Drawer_Music_Icon")) {
        if (!Drawer.musicButtonVisible && this.activePage !== "music") {
          return;
        }
        if (this.activePage === "music") {
          Drawer.registeredViews.get("music")?.onDeactivate?.();
          this.activePage = "roster";
        } else {
          this.activePage = "music";
        }
        this.refresh();
      } else if (target.closest(".CRABS_Drawer_Layout_Icon")) {
        if (this.activePage !== "roster") {
          Drawer.registeredViews.get(this.activePage)?.onDeactivate?.();
          this.activePage = "roster";
          this.refresh();
          return;
        }

        try {
          Drawer.stateDelegate?.cycleLayout?.();
        } catch (e) {
          console.error("[CRABS Drawer] Error cycling drawer layout:", e);
        }
        this.refresh();
      } else if (target.closest(".CRABS_Drawer_Close_Icon")) {
        event.stopPropagation();
        if (this.activePage !== "roster") {
          Drawer.registeredViews.get(this.activePage)?.onDeactivate?.();
          this.activePage = "roster";
          this.refresh();
        } else {
          this.close();
        }
      }
    });
  }

  public toggle(page?: DrawerPage): void {
    if (!page) {
      this.isOpen ? this.close() : this.open();
      return;
    }

    const isCurrentPage = this.activePage === page;

    if (this.isOpen && isCurrentPage) {
      this.close();
      return;
    }

    this.open(page);
  }

  public open(page?: DrawerPage): void {
    if (!this.instance) return;

    let isMapActive = false;
    try {
      isMapActive = Boolean(this.isMap());
    } catch {
      isMapActive = false;
    }

    if (page === "keys" && !isMapActive) {
      Notification.send({
        message: translate("drawer.errors.not_on_map"),
      });
      return;
    }

    this.activePage = page || "roster";

    this.refresh();
    this.isOpen = true;
    this.instance.classList.remove("drawer-closed");
    this.instance.classList.add("drawer-open");
  }

  public close(): void {
    if (!this.instance) return;
    this.isOpen = false;
    this.instance.classList.remove("drawer-open");
    this.instance.classList.add("drawer-closed");
    this.closeDockContextMenu();
    document.dispatchEvent(new CustomEvent("crabs:drawer-closed"));

    try {
      const currentView = Drawer.registeredViews.get(this.activePage);
      currentView?.onDeactivate?.();
    } catch (err) {
      console.error("[CRABS Drawer] Error during view onDeactivate:", err);
    }

    this.activePage = "roster";
    try {
      Drawer.stateDelegate?.onClearTracking?.();
    } catch (err) {
      console.error("[CRABS Drawer] Error clearing delegate tracking:", err);
    }
  }
}
