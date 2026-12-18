import {
  CRABS_Base,
  Drawer,
  Assets,
  ACHIEVEMENTS,
  CHECKLIST_UPDATED_EVENT,
  getUnlockedAchievements,
  unlockAchievement,
  resetAllAchievements,
  registerChecklistNotifier,
  translate,
} from "../base";
import { Notification } from "../notifications/notifications";
import { Tutorial } from "../tutorial/tutorial";
import { CrossMod } from "../crossmod/crossmod";
import { ModSDKModAPI } from "bondage-club-mod-sdk";
import "./templates/help.css";
import helptemplate from "./templates/help.html";

import locales from "./i18n.json";

/**
 * Class representing the help system and documentation viewer.
 * @extends CRABS_Base
 */
export class Help extends CRABS_Base {
  private boundChecklistRefreshHandler: (() => void) | null = null;

  constructor(CRABS: ModSDKModAPI) {
    super(CRABS, "help", locales);
    registerChecklistNotifier((entry) => {
      Notification.send({
        title: translate("base.checklist.toast_title", {
          title: translate(entry.titleKey),
        }),
        message: translate(entry.unlockedTextKey),
        image: entry.iconKey as any,
        duration: 5000,
      });
    });
    Drawer.registerView({
      id: "help",
      title: () => this.t("title.help"),
      render: () => this.showHelp(false),
      onMount: (root) => this.mountHelpEvents(root),
      showSort: false,
      showLayout: false,
    });
  }

  private renderChecklistRows(container: HTMLElement): void {
    const unlocked = new Set(getUnlockedAchievements());
    const visible = ACHIEVEMENTS.filter(
      (a) => !a.secret || unlocked.has(a.id),
    );

    container.innerHTML = visible
      .map((ach) => {
        const isUnlocked = unlocked.has(ach.id);
        const stateClass = isUnlocked ? "unlocked" : "locked";
        const title = translate(ach.titleKey);
        const desc = isUnlocked
          ? translate(ach.unlockedTextKey)
          : translate("base.checklist.locked");
        const iconHtml = Assets.printimage({
          key: ach.iconKey as any,
          css_class_override: "CRABS_checklist_img",
          tooltip_override: false,
          alt_override: title,
        });
        return `
          <div class="CRABS_checklist_row ${stateClass}">
            <div class="CRABS_checklist_icon">${iconHtml}</div>
            <div class="CRABS_checklist_info">
              <div class="CRABS_checklist_name">${title}</div>
              <div class="CRABS_checklist_desc">${desc}</div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  /**
   * Renders the Help view inline inside the chat log and binds interactive events.
   *
   * @returns {void}
   */
  public openInChat(): void {
    this.buildui(this.showHelp(), "CRABS_Help");
    const root = document.getElementById("CRABS_Help");
    if (root) {
      this.mountHelpEvents(root);
    }
    const helpButton = document.getElementById("CRABS_Help_Icon");
    if (helpButton) helpButton.style.display = "none";
  }

  private mountHelpEvents(root: HTMLElement): void {
    const logoBtn = root.querySelector("#CRABS_help_secret_logo");
    const mainEl = root.querySelector("#CRABS_help_main") as HTMLElement | null;
    const checklistEl = root.querySelector(
      "#CRABS_checklist_panel",
    ) as HTMLElement | null;
    const rowsEl = root.querySelector(
      "#CRABS_checklist_rows",
    ) as HTMLElement | null;
    const backBtn = root.querySelector("#CRABS_checklist_back");
    const codeInput = root.querySelector(
      "#CRABS_checklist_code_input",
    ) as HTMLInputElement | null;

    if (!mainEl || !checklistEl || !rowsEl) return;

    let isChecklistOpen = false;

    const tutorialLink = root.querySelector("#CRABS_help_tutorial_link");
    tutorialLink?.addEventListener("click", (e) => {
      e.preventDefault();
      Tutorial.launch();
    });

    logoBtn?.addEventListener("click", () => {
      mainEl.style.display = "none";
      checklistEl.style.display = "block";
      isChecklistOpen = true;
      if (codeInput) codeInput.value = "";
      this.renderChecklistRows(rowsEl);
    });

    backBtn?.addEventListener("click", () => {
      checklistEl.style.display = "none";
      mainEl.style.display = "block";
      isChecklistOpen = false;
      if (codeInput) codeInput.value = "";
    });

    codeInput?.addEventListener("keydown", (e) => {
      e.stopPropagation();
    });

    codeInput?.addEventListener("input", () => {
      const value = codeInput.value.trim().toLowerCase();
      // type sin.1337 in the secret checklist page to earn a special unique achievement!
      if (value === "sin.1337") {
        codeInput.value = "";
        unlockAchievement("cheater");
        this.renderChecklistRows(rowsEl);
      } else if (value === "sin.reset") {
        codeInput.value = "";
        resetAllAchievements();
        this.renderChecklistRows(rowsEl);
      }
    });

    if (this.boundChecklistRefreshHandler) {
      window.removeEventListener(
        CHECKLIST_UPDATED_EVENT,
        this.boundChecklistRefreshHandler,
      );
    }
    this.boundChecklistRefreshHandler = () => {
      if (isChecklistOpen && checklistEl.isConnected) {
        this.renderChecklistRows(rowsEl);
      }
    };
    window.addEventListener(
      CHECKLIST_UPDATED_EVENT,
      this.boundChecklistRefreshHandler,
    );
  }

  public showHelp(wrapper: boolean = true): string {
    const iconSettings = Assets.printimage({
      key: "settings",
      css_class_override: "CRABS_help_icon_small",
    });

    const isBCTweaksActive = CrossMod.detectMod("BCTweaks");
    const isAFCActive = CrossMod.detectMod("AbundantiaFlorumChromatica");
    const isWCEActive = CrossMod.isWCEInstalled();
    const isBCXActive =
      CrossMod.detectMod("BCX") || window.bcx != null;

    const templateVariables: Record<string, string> = {
      Help_Title:
        `CRABS ${__VERSION__} ${__BRANCH__}`.trim() +
        ` ${this.t("header.documentation_title")}`,
      Branch: __BRANCH__,
      Logo: Assets.printimage({ key: "logo" }),

      // Badges
      Badge_Admin: Assets.printimage({
        key: "admin",
        css_class_override: "CRABS_help_icon_small",
      }),
      Badge_VIP: Assets.printimage({
        key: "vip",
        css_class_override: "CRABS_help_icon_small",
      }),
      Badge_Player: Assets.printimage({
        key: "player",
        css_class_override: "CRABS_help_icon_small",
      }),

      // Relational Icons
      Icon_You: Assets.printimage({
        key: "you",
        css_class_override: "CRABS_help_icon_small",
      }),
      Icon_Owner: Assets.printimage({
        key: "owner",
        css_class_override: "CRABS_help_icon_small",
      }),
      Icon_Sub: Assets.printimage({
        key: "sub",
        css_class_override: "CRABS_help_icon_small",
      }),
      Icon_Trial: Assets.printimage({
        key: "trial",
        css_class_override: "CRABS_help_icon_small",
      }),
      Icon_Lover: Assets.printimage({
        key: "lover",
        css_class_override: "CRABS_help_icon_small",
      }),
      Icon_Family: Assets.printimage({
        key: "family",
        css_class_override: "CRABS_help_icon_small",
      }),
      Icon_Friend: Assets.printimage({
        key: "friend",
        css_class_override: "CRABS_help_icon_small",
      }),
      Icon_Whitelist: Assets.printimage({
        key: "whitelist",
        css_class_override: "CRABS_help_icon_small",
      }),
      Icon_Blacklist: Assets.printimage({
        key: "blacklist",
        css_class_override: "CRABS_help_icon_small",
      }),
      Icon_Ghost: Assets.printimage({
        key: "ghost",
        css_class_override: "CRABS_help_icon_small",
      }),

      // Integration Specific Icons & Statuses
      Icon_BestFriend: Assets.printimage({
        key: "bestfriend",
        css_class_override: "CRABS_help_icon_small",
      }),
      Icon_LoverExtended: Assets.printimage({
        key: "lover_extended",
        css_class_override: "CRABS_help_icon_small",
      }),
      Status_BCTweaks: isBCTweaksActive ? "active" : "inactive",
      Status_AFC: isAFCActive ? "active" : "inactive",
      Status_WCE: isWCEActive ? "active" : "inactive",
      Status_BCX: isBCXActive ? "active" : "inactive",

      Settings_Intro: this.t("settings_guide.intro", {
        icon: iconSettings,
      }),
    };

    const wrapperVariables = {
      TitleBar: `CRABS: ${this.t("title.default")}`,
      Close: Assets.printimage({
        key: "close",
        tooltip_override: this.t("controls.close_dialog"),
        data: ["elementid", "CRABS_Help"],
      }),
    };

    return this.template(
      helptemplate,
      templateVariables,
      wrapper,
      wrapperVariables,
    );
  }
}
