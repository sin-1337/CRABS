/**
 * CRABS Assets Module
 *
 * This module handles all asset management for the CRABS mod, including:
 * - Image assets (logos, icons, and other graphical elements)
 * - Asset storage and retrieval system
 * - Image printing functionality for displaying icons in chat
 *
 * The module provides a centralized location for all image assets used throughout
 * the mod, for managing and updating graphical elements.
 */

import { registerTranslations, translate } from "./localization";
import locales from "./i18n.json";
import type { ImageStore, AudioStore, PrintImage } from "./types";

/**
 * Static class for managing and retrieving mod assets.
 */
export abstract class Assets {
  private static isInitialized = false;

  /**
   * Bootstraps and registers the asset localization dictionary once.
   * @private
   */
  private static init(): void {
    if (Assets.isInitialized) return;

    registerTranslations("assets", locales);
    Assets.isInitialized = true;
  }

  protected static readonly IMAGES: ImageStore = {
    basePath:
      typeof __BRANCH__ !== "undefined" && __BRANCH__ === "Test"
        ? "http://localhost:8080/CRABS/images/"
        : "https://sin-1337.github.io/CRABS/images/",

    image: {
      logo: {
        file: "CRABS_Logo.webp",
        altKey: "alt.logo",
        class: "CRABS_logo",
      },
      static_logo: {
        file: "CRABS_Logo.webp",
        altKey: "alt.logo",
        class: "CRABS_logo",
      },
      animated_logo: {
        file: "CRABS_Logo_anim.webp",
        altKey: "alt.logo",
        class: "CRABS_logo",
      },
      rave: {
        file: "CRABS_logo_rave.webp",
        altKey: "alt.rave",
        class: "CRABS_logo",
      },
      menu_cards: {
        file: "Menu_Cards.svg",
        altKey: "alt.menu_cards",
        class: "CRABS_menu_icon",
      },
      menu_rows: {
        file: "Menu_Rows.svg",
        altKey: "alt.menu_rows",
        class: "CRABS_menu_icon",
      },
      menu_rows_compressed: {
        file: "Menu_Rows_Compressed.svg",
        altKey: "alt.menu_rows_compressed",
        class: "CRABS_menu_icon",
      },
      error: {
        file: "error.svg",
        altKey: "alt.error",
        toolTipKey: "tooltips.error",
        class: "CRABS_error_icon",
      },
      sort: {
        file: "sort.svg",
        altKey: "alt.sort",
        toolTipKey: "tooltips.sort",
        class: "CRABS_Sort_Icon",
      },
      close: {
        file: "close.svg",
        altKey: "alt.close",
        toolTipKey: "tooltips.close",
        class: "CRABS_close",
      },
      roster: {
        file: "roster.svg",
        altKey: "alt.roster",
        toolTipKey: "tooltips.roster",
        class: "CRABS_Roster_Icon",
      },
      help: {
        file: "help.svg",
        altKey: "alt.help",
        toolTipKey: "tooltips.help",
        class: "CRABS_Help_Icon",
      },
      history: {
        file: "history.svg",
        altKey: "alt.history",
        toolTipKey: "tooltips.history",
        class: "CRABS_History_Icon",
      },
      profile: {
        file: "profile.svg",
        altKey: "alt.profile",
        toolTipKey: "tooltips.profile",
        class: "CRABS_Profile_Icon",
      },
      settings: {
        file: "settings.svg",
        altKey: "alt.settings",
        toolTipKey: "tooltips.settings",
        class: "CRABS_Settings_Icon",
      },
      admin: {
        file: "admin.svg",
        altKey: "alt.admin",
        toolTipKey: "tooltips.admin",
        class: "CRABS_badge",
      },
      vip: {
        file: "vip.svg",
        altKey: "alt.vip",
        toolTipKey: "tooltips.vip",
        class: "CRABS_badge",
      },
      player: {
        file: "player.svg",
        altKey: "alt.player",
        toolTipKey: "tooltips.player",
        class: "CRABS_badge",
      },
      you: {
        file: "you.svg",
        altKey: "alt.you",
        toolTipKey: "tooltips.you",
        class: "CRABS_icon",
      },
      owner: {
        file: "owner.svg",
        altKey: "alt.owner",
        toolTipKey: "tooltips.owner",
        class: "CRABS_icon",
      },
      sub: {
        file: "sub.svg",
        altKey: "alt.sub",
        toolTipKey: "tooltips.sub",
        class: "CRABS_icon",
      },
      family: {
        file: "family.svg",
        altKey: "alt.family",
        toolTipKey: "tooltips.family",
        class: "CRABS_icon",
      },
      trial: {
        file: "trial.svg",
        altKey: "alt.trial",
        toolTipKey: "tooltips.trial",
        class: "CRABS_icon",
      },
      lover: {
        file: "lover.svg",
        altKey: "alt.lover",
        toolTipKey: "tooltips.lover",
        class: "CRABS_icon",
      },
      lover_extended: {
        file: "lover_extended.svg",
        altKey: "alt.lover",
        toolTipKey: "tooltips.lover",
        class: "CRABS_icon",
      },
      bestfriend: {
        file: "bestfriend.svg",
        altKey: "alt.bestfriend",
        toolTipKey: "tooltips.bestfriend",
        class: "CRABS_icon",
      },
      friend: {
        file: "friends.svg",
        altKey: "alt.friend",
        toolTipKey: "tooltips.friend",
        class: "CRABS_icon",
      },
      whitelist: {
        file: "whitelist.svg",
        altKey: "alt.whitelist",
        toolTipKey: "tooltips.whitelist",
        class: "CRABS_icon",
      },
      blacklist: {
        file: "blacklist.svg",
        altKey: "alt.blacklist",
        toolTipKey: "tooltips.blacklist",
        class: "CRABS_icon",
      },
      ghost: {
        file: "ghost.svg",
        altKey: "alt.ghost",
        toolTipKey: "tooltips.ghost",
        class: "CRABS_icon",
      },
      thought: {
        file: "thought.svg",
        altKey: "alt.thought",
        class: "CRABS_icon",
      },
      compass: {
        file: "compass.svg",
        altKey: "alt.compass",
        toolTipKey: "tooltips.compass",
        class: "CRABS_icon",
      },
      connected: {
        file: "connected.svg",
        altKey: "alt.connected",
        toolTipKey: "tooltips.connected",
      },
      keyGold: {
        file: "keyGold.webp",
        altKey: "alt.key_gold",
        toolTipKey: "tooltips.key_gold",
        class: "CRABS_key-icons",
      },
      keySilver: {
        file: "keySilver.webp",
        altKey: "alt.key_silver",
        toolTipKey: "tooltips.key_silver",
        class: "CRABS_key-icons",
      },
      keyBronze: {
        file: "keyBronze.webp",
        altKey: "alt.key_bronze",
        toolTipKey: "tooltips.key_bronze",
        class: "CRABS_key-icons",
      },
      keyNull: {
        file: "keyNull.svg",
        altKey: "alt.key_null",
        toolTipKey: "tooltips.key_null",
        class: "CRABS_key-icons",
      },
      blindNone: {
        file: "blindNone.svg",
        altKey: "alt.blind_none",
        toolTipKey: "tooltips.blind_none",
      },
      blindLight: {
        file: "BlindLight.webp",
        altKey: "alt.blind_light",
        toolTipKey: "tooltips.blind_light",
      },
      blindNormal: {
        file: "BlindNormal.webp",
        altKey: "alt.blind_normal",
        toolTipKey: "tooltips.blind_normal",
      },
      blindHeavy: {
        file: "BlindHeavy.webp",
        altKey: "alt.blind_heavy",
        toolTipKey: "tooltips.blind_heavy",
      },
      blindTotal: {
        file: "BlindHeavy.webp",
        altKey: "alt.blind_total",
        toolTipKey: "tooltips.blind_total",
      },
      deafNone: {
        file: "deafNone.svg",
        altKey: "alt.deaf_none",
        toolTipKey: "tooltips.deaf_none",
      },
      deafLight: {
        file: "DeafLight.webp",
        altKey: "alt.deaf_light",
        toolTipKey: "tooltips.deaf_light",
      },
      deafNormal: {
        file: "DeafNormal.webp",
        altKey: "alt.deaf_normal",
        toolTipKey: "tooltips.deaf_normal",
      },
      deafHeavy: {
        file: "DeafHeavy.webp",
        altKey: "alt.deaf_heavy",
        toolTipKey: "tooltips.deaf_heavy",
      },
      deafTotal: {
        file: "DeafHeavy.webp",
        altKey: "alt.deaf_total",
        toolTipKey: "tooltips.deaf_total",
      },
      gagNone: {
        file: "gagNone.svg",
        altKey: "alt.gag_none",
        toolTipKey: "tooltips.gag_none",
      },
      gagVeryLight: {
        file: "GagLight.webp",
        altKey: "alt.gag_very_light",
        toolTipKey: "tooltips.gag_very_light",
      },
      gagEasy: {
        file: "GagLight.webp",
        altKey: "alt.gag_easy",
        toolTipKey: "tooltips.gag_easy",
      },
      gagLight: {
        file: "GagLight.webp",
        altKey: "alt.gag_light",
        toolTipKey: "tooltips.gag_light",
      },
      gagNormal: {
        file: "GagNormal.webp",
        altKey: "alt.gag_normal",
        toolTipKey: "tooltips.gag_normal",
      },
      gagMedium: {
        file: "GagNormal.webp",
        altKey: "alt.gag_medium",
        toolTipKey: "tooltips.gag_medium",
      },
      gagHeavy: {
        file: "GagHeavy.webp",
        altKey: "alt.gag_heavy",
        toolTipKey: "tooltips.gag_heavy",
      },
      gagVeryHeavy: {
        file: "GagHeavy.webp",
        altKey: "alt.gag_very_heavy",
        toolTipKey: "tooltips.gag_very_heavy",
      },
      gagTotal: {
        file: "GagTotal.webp",
        altKey: "alt.gag_total",
        toolTipKey: "tooltips.gag_total",
      },
      gagTotal2: {
        file: "GagTotal.webp",
        altKey: "alt.gag_total",
        toolTipKey: "tooltips.gag_total",
      },
      gagTotal3: {
        file: "GagTotal.webp",
        altKey: "alt.gag_total",
        toolTipKey: "tooltips.gag_total",
      },
      gagTotal4: {
        file: "GagTotal.webp",
        altKey: "alt.gag_total",
        toolTipKey: "tooltips.gag_total",
      },
      tut_banner: { file: "tutorial/01-banner.webp" },
      tut_tab: { file: "tutorial/02-tab.webp" },
      tut_drawer: { file: "tutorial/03-drawer.webp" },
      tut_music: { file: "tutorial/04-music.webp" },
      tut_hover: { file: "tutorial/05-hover.webp" },
      tut_hover_avatar: { file: "tutorial/06-hover-avatar.webp" },
      tut_name_highlight: { file: "tutorial/07-name-highlight.webp" },
      tut_keys: { file: "tutorial/08-keys.webp" },
      tut_keys_page: { file: "tutorial/09-keys-page.webp" },
      tut_settings_overview: { file: "tutorial/10-settings-overview.webp" },
      tut_settings_general: { file: "tutorial/11-settings-general.webp" },
      tut_settings_drawer: { file: "tutorial/12-settings-drawer.webp" },
      tut_settings_immersion: { file: "tutorial/13-settings-immersion.webp" },
      tut_settings_maps: { file: "tutorial/14-settings-maps.webp" },
      tut_settings_chat: { file: "tutorial/15-settings-chat.webp" },
      tut_settings_chat_2: { file: "tutorial/16-settings-chat-2.webp" },
      tut_settings_config: { file: "tutorial/17-settings-config.webp" },
      tut_drawer_docking: { file: "tutorial/18-drawer-docking.webp" },
      tut_alt_tracker: { file: "tutorial/19-alt-tracker.webp" },
      char_angry: { file: "tutorial/characters/sin-angry.webp" },
      char_arms_crossed: { file: "tutorial/characters/sin-arms-crossed.webp" },
      char_blowkiss: { file: "tutorial/characters/sin-blowkiss.webp" },
      char_byebye: { file: "tutorial/characters/sin-byebye.webp" },
      char_catears_horrified: { file: "tutorial/characters/sin-catears-horrified.webp" },
      char_confused: { file: "tutorial/characters/sin-confused.webp" },
      char_cough: { file: "tutorial/characters/sin-cough.webp" },
      char_curtsy: { file: "tutorial/characters/sin-curtsy.webp" },
      char_defiant_coldstare: { file: "tutorial/characters/sin-defiant-coldstare.webp" },
      char_defiant_coldstare_catears: { file: "tutorial/characters/sin-defiant-coldstare-catears.webp" },
      char_defiant_sicem: { file: "tutorial/characters/sin-defiant-sicem.webp" },
      char_defiant_sicem_catears: { file: "tutorial/characters/sin-defiant-sicem-catears.webp" },
      char_determined: { file: "tutorial/characters/sin-determined.webp" },
      char_dunce_wyme: { file: "tutorial/characters/sin-dunce-wyme.webp" },
      char_dunce: { file: "tutorial/characters/sin-dunce.webp" },
      char_embarrassed: { file: "tutorial/characters/sin-embarrassed.webp" },
      char_exasperated: { file: "tutorial/characters/sin-exasperated.webp" },
      char_excited: { file: "tutorial/characters/sin-excited.webp" },
      char_eyeroll: { file: "tutorial/characters/sin-eyeroll.webp" },
      char_facepalm: { file: "tutorial/characters/sin-facepalm.webp" },
      char_frustrated: { file: "tutorial/characters/sin-frustrated.webp" },
      char_hands_folded: { file: "tutorial/characters/sin-hands-folded.webp" },
      char_hands_on_hips: { file: "tutorial/characters/sin-hands-on-hips.webp" },
      char_idea: { file: "tutorial/characters/sin-idea.webp" },
      char_indignant: { file: "tutorial/characters/sin-indignant.webp" },
      char_pointing_down: { file: "tutorial/characters/sin-pointing-down-kneeling.webp" },
      char_pointing_left: { file: "tutorial/characters/sin-pointing-left.webp" },
      char_pointing_right: { file: "tutorial/characters/sin-pointing-right.webp" },
      char_pointing_right_v2: { file: "tutorial/characters/sin-pointing-right-variant2.webp" },
      char_pointing_upper_right: { file: "tutorial/characters/sin-pointing-upper-right.webp" },
      char_sneeze: { file: "tutorial/characters/sin-sneeze.webp" },
      char_sore: { file: "tutorial/characters/sin-sore.webp" },
      char_thinking: { file: "tutorial/characters/sin-thinking.webp" },
      char_thinking2: { file: "tutorial/characters/sin-thinking2.webp" },
      char_tickle: { file: "tutorial/characters/sin-tickle.webp" },
      char_turned_upset: { file: "tutorial/characters/sin-turned-around-upset.webp" },
      char_very_excited: { file: "tutorial/characters/sin-very-excited.webp" },
      char_whisper: { file: "tutorial/characters/sin-whisper.webp" },
      char_wink: { file: "tutorial/characters/sin-wink.webp" },
      gang_around_corner: { file: "tutorial/characters/gang-aroundcorner-annoyed.webp" },
      gang_angry_runaway: { file: "tutorial/characters/gang-angry-runaway.webp" },
      gang_bonked: { file: "tutorial/characters/gang-bonked.webp" },
      gang_dunce: { file: "tutorial/characters/gang-dunce.webp" },
      gang_laughing: { file: "tutorial/characters/gang-laughing.webp" },
      gang_neutral: { file: "tutorial/characters/gang-neutral.webp" },
      gang_run: { file: "tutorial/characters/gang-run.webp" },
      gang_smirk: { file: "tutorial/characters/gang-smirk.webp" },
      sonic_determined: { file: "tutorial/characters/sonic-determined.webp" },
      sonic_bonked: { file: "tutorial/characters/sonic-bonked.webp" },
      sonic_gettingaway: { file: "tutorial/characters/sonic-gettingaway.webp" },
      sonic_gettingaway_laughing: { file: "tutorial/characters/sonic-gettingaway-laughing.webp" },
      sonic_laughing_tears: { file: "tutorial/characters/sonic-laughing-tears.webp" },
      sonic_nofair_runaway: { file: "tutorial/characters/sonic-nofair-runaway.webp" },
      sonic_run: { file: "tutorial/characters/sonic-run.webp" },
      sonic_scared: { file: "tutorial/characters/sonic-scared.webp" },
      sonic_smirk_catears: { file: "tutorial/characters/sonic-smirk-catears.webp" },
      tendy_idle: { file: "tutorial/characters/tendy-idle.webp" },
      blake_excited: { file: "tutorial/characters/blake-excited.webp" },
      blake_hug: { file: "tutorial/characters/blake-hug.webp" },
      sin_blake_hug: { file: "tutorial/characters/sin-blake-hug.webp" },
      blake_byebye: { file: "tutorial/characters/blake-byebye.webp" },
      checklist_rave: { file: "checklist/rave.webp" },
      checklist_flunk: { file: "checklist/flunk.webp" },
      checklist_dunce: { file: "checklist/dunce.webp" },
      checklist_pinch: { file: "checklist/pinch.webp" },
      checklist_speed_demon: { file: "checklist/speed_demon.webp" },
      checklist_my_hero: { file: "checklist/my_hero.webp" },
      checklist_cheater: { file: "checklist/cheater.webp" },
    },
  } as const;

  protected static readonly AUDIO: AudioStore = {
    basePath: "https://sin-1337.github.io/CRABS/audio/",

    audio: {
      rave: {
        file: "Rave.mp3",
      },
    },
  } as const;

  /**
   * Returns the full URL for a given image asset key.
   *
   * @param {Extract<keyof typeof Assets.IMAGES.image, string>} key - Image key from the assets object.
   * @returns {string} Full path URL to the image asset.
   */
  public static getimage(
    key: Extract<keyof typeof Assets.IMAGES.image, string>,
  ): string {
    const imgObj = Assets.IMAGES.image[key];

    if (!imgObj) {
      console.warn(`Missing image key: ${key}`);
      return `${Assets.IMAGES.basePath}${Assets.IMAGES.image["error"].file}`;
    }

    return `${Assets.IMAGES.basePath}${imgObj.file}`;
  }

  /**
   * Generates an HTML string for displaying an image asset.
   *
   * @param {PrintImage} params - Object containing image configuration.
   * @param {string} params.key - Image key from the assets object.
   * @param {string} [params.css_class_override] - Optional CSS class to apply to the image.
   * @param {string} [params.css_style] - Optional inline CSS style to apply to the image.
   * @param {string} [params.tooltip_override] - Optional tooltip text to display.
   * @param {string} [params.alt_override] - Optional alt text for the image.
   * @param {[string, string]} [params.data] - Optional data attribute as a [key, value] pair.
   * @returns {string} HTML string representing the icon and optional tooltip wrapper.
   */
  public static printimage({
    key,
    css_class_override,
    css_style = "",
    tooltip_override,
    alt_override,
    data,
  }: PrintImage): string {
    Assets.init();

    const images = Assets.IMAGES.image;

    if (!(key in images)) {
      console.warn(
        `CRABS Assets: Key "${key}" not found in store! Falling back to error icon.`,
      );
      css_class_override = undefined;
    }

    const imgData = key in images ? images[key] : images["error"];

    const defaultAlt = imgData.altKey
      ? translate(`assets.${imgData.altKey}`)
      : key;
    const defaultTooltip = imgData.toolTipKey
      ? translate(`assets.${imgData.toolTipKey}`)
      : "";

    const css_class = css_class_override || imgData.class || "";

    // If explicitly null or false, suppress the tooltip entirely.
    // If a string, use it. If true or undefined, fall back to defaultTooltip.
    let tooltip = "";
    if (tooltip_override === false || tooltip_override === null) {
      tooltip = "";
    } else if (typeof tooltip_override === "string") {
      tooltip = tooltip_override;
    } else {
      tooltip = defaultTooltip;
    }

    const alt = alt_override || defaultAlt;

    let html = "";
    if (tooltip !== "") html += `<div class='CRABS_tooltip-wrapper'>`;

    html += `<img `;
    if (data) html += `data-${data[0]}="${data[1]}" `;
    if (alt !== "") html += `alt="${alt}" `;
    html += `src="${Assets.IMAGES.basePath}${imgData.file}" `;
    if (css_class !== "") html += `class="${css_class}" `;
    if (css_style !== "") html += `style="${css_style}" `;
    html += `>`;

    if (tooltip !== "") {
      html += `<div class='CRABS_tooltip'>${tooltip}</div></div>`;
    }

    return html;
  }

  /**
   * Plays an audio asset based on the provided key.
   *
   * @param {Exclude<keyof typeof Assets.AUDIO, "basePath">} key - Audio key from the assets object.
   * @returns {void}
   */
  public static PlayAudio(
    key: Exclude<keyof typeof Assets.AUDIO.audio, "basePath">,
  ): void {
    const audioObj = Assets.AUDIO.audio[key];

    if (audioObj && typeof audioObj === "object" && "file" in audioObj) {
      const url = `${Assets.AUDIO.basePath}${audioObj.file}`;
      const audio = new Audio(url);
      audio
        .play()
        .catch((error) => console.error(`Failed to play audio: ${key}`, error));
    } else {
      console.warn(`Missing or invalid audio key: ${key}`);
    }
  }
}
