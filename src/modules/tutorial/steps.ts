/**
 * CRABS Tutorial Step Definitions
 *
 * Ordered sequence of interactive walkthrough slides, chapter/section metadata,
 * character poses, speech bubble coordinates, and screenshot props.
 *
 * @module tutorial/steps
 */

/** Ordered list of all tutorial slides shown in the guided walkthrough. */
export const TUTORIAL_STEPS: TutorialStep[] = [
  // ─── CHAPTER 1: WELCOME & HOW TO USE ────────────────────────
  {
    id: "welcome",
    chapterId: "basics",
    chapterTitleKey: "chapters.basics",
    poseKey: "char_very_excited",
    i18nKey: "steps.welcome",
    characterPos: { top: 62, left: 50 },
    bubblePos: { top: 28, left: 50 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 380,
  },
  {
    id: "intro_sin",
    chapterId: "basics",
    chapterTitleKey: "chapters.basics",
    poseKey: "char_curtsy",
    i18nKey: "steps.intro_sin",
    characterPos: { top: 62, left: 50 },
    bubblePos: { top: 28, left: 50 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
  },
  {
    id: "tutorial_reopen",
    chapterId: "basics",
    chapterTitleKey: "chapters.basics",
    poseKey: "char_hands_folded",
    i18nKey: "steps.tutorial_reopen",
    characterPos: { top: 62, left: 50 },
    bubblePos: { top: 28, left: 50 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 390,
  },
  {
    id: "tutorial_guide_close",
    chapterId: "basics",
    chapterTitleKey: "chapters.basics",
    poseKey: "char_pointing_upper_right",
    i18nKey: "steps.tutorial_guide_close",
    characterPos: { top: 44, left: 78 },
    bubblePos: { top: 24, left: 48 },
    bubbleTail: "tail-right",
    bubbleMaxWidth: 390,
  },
  {
    id: "tutorial_guide",
    chapterId: "basics",
    chapterTitleKey: "chapters.basics",
    poseKey: "char_pointing_left",
    i18nKey: "steps.tutorial_guide",
    characterPos: { top: 58, left: 32 },
    bubblePos: { top: 26, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 390,
  },
  {
    id: "tutorial_guide_nav",
    chapterId: "basics",
    chapterTitleKey: "chapters.basics",
    poseKey: "char_pointing_down",
    i18nKey: "steps.tutorial_guide_nav",
    characterPos: { top: 68, left: 27 },
    bubblePos: { top: 34, left: 29 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 380,
  },
  {
    id: "design_philosophy",
    chapterId: "basics",
    chapterTitleKey: "chapters.basics",
    poseKey: "char_idea",
    i18nKey: "steps.design_philosophy",
    characterPos: { top: 68, left: 50 },
    bubblePos: { top: 30, left: 50 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 460,
  },

  // ─── CHAPTER 2: ROOM BANNER ─────────────────────────────────
  {
    id: "banners",
    chapterId: "banner",
    chapterTitleKey: "chapters.banner",
    poseKey: "char_pointing_right",
    i18nKey: "steps.banners",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
    props: [
      {
        assetKey: "tut_banner",
        top: 48,
        left: 73,
        maxWidth: 520,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "banners_actions",
    chapterId: "banner",
    chapterTitleKey: "chapters.banner",
    poseKey: "char_excited",
    i18nKey: "steps.banners_actions",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
    props: [
      {
        assetKey: "tut_banner",
        top: 48,
        left: 73,
        maxWidth: 520,
        highlightGlow: true,
      },
    ],
  },

  // ─── CHAPTER 2: ROSTER DRAWER ───────────────────────────────
  {
    id: "drawer_open",
    chapterId: "drawer",
    chapterTitleKey: "chapters.drawer",
    poseKey: "char_pointing_right",
    i18nKey: "steps.drawer_open",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 390,
    props: [
      {
        assetKey: "tut_tab",
        top: 48,
        left: 76,
        maxWidth: 300,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "drawer_docking",
    chapterId: "drawer",
    chapterTitleKey: "chapters.drawer",
    poseKey: "char_thinking2",
    i18nKey: "steps.drawer_docking",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
    props: [
      {
        assetKey: "tut_drawer_docking",
        top: 48,
        left: 74,
        maxWidth: 360,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "drawer_counters",
    chapterId: "drawer",
    chapterTitleKey: "chapters.drawer",
    poseKey: "char_pointing_upper_right",
    i18nKey: "steps.drawer_counters",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
    props: [
      {
        assetKey: "tut_drawer",
        top: 48,
        left: 73,
        maxWidth: 560,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "drawer_cards",
    chapterId: "drawer",
    chapterTitleKey: "chapters.drawer",
    poseKey: "char_excited",
    i18nKey: "steps.drawer_cards",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
    props: [
      {
        assetKey: "tut_drawer",
        top: 48,
        left: 73,
        maxWidth: 560,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "drawer_controls",
    chapterId: "drawer",
    chapterTitleKey: "chapters.drawer",
    poseKey: "char_pointing_right_v2",
    i18nKey: "steps.drawer_controls",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
    props: [
      {
        assetKey: "tut_drawer",
        top: 48,
        left: 73,
        maxWidth: 560,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "music_player",
    chapterId: "drawer",
    chapterTitleKey: "chapters.drawer",
    poseKey: "char_excited",
    i18nKey: "steps.music_player",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
    props: [
      {
        assetKey: "tut_music",
        top: 48,
        left: 73,
        maxWidth: 520,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "history_panel",
    chapterId: "drawer",
    chapterTitleKey: "chapters.drawer",
    poseKey: "char_thinking",
    i18nKey: "steps.history_panel",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
    props: [
      {
        assetKey: "tut_drawer",
        top: 48,
        left: 73,
        maxWidth: 560,
        highlightGlow: true,
      },
    ],
  },

  // ─── CHAPTER 3: HOVER & TRACKING ────────────────────────────
  {
    id: "hover_focus",
    chapterId: "hover",
    chapterTitleKey: "chapters.hover",
    poseKey: "char_pointing_right_v2",
    i18nKey: "steps.hover_focus",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 23, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 410,
    props: [
      {
        assetKey: "tut_hover",
        top: 48,
        left: 73,
        maxWidth: 520,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "reverse_compass",
    chapterId: "hover",
    chapterTitleKey: "chapters.hover",
    poseKey: "char_idea",
    i18nKey: "steps.reverse_compass",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
    props: [
      {
        assetKey: "tut_hover_avatar",
        top: 48,
        left: 73,
        maxWidth: 540,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "chat_mentions",
    chapterId: "hover",
    chapterTitleKey: "chapters.hover",
    poseKey: "char_excited",
    i18nKey: "steps.chat_mentions",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
    props: [
      {
        assetKey: "tut_name_highlight",
        top: 48,
        left: 73,
        maxWidth: 520,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "whisper_plus",
    chapterId: "hover",
    chapterTitleKey: "chapters.hover",
    poseKey: "char_idea",
    i18nKey: "steps.whisper_plus",
    characterPos: { top: 62, left: 50 },
    bubblePos: { top: 28, left: 50 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 410,
  },

  // ─── CHAPTER 4: MAP KEYS ────────────────────────────────────
  {
    id: "map_keys",
    chapterId: "keys",
    chapterTitleKey: "chapters.keys",
    poseKey: "char_pointing_upper_right",
    i18nKey: "steps.map_keys",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
    props: [
      {
        assetKey: "tut_keys",
        top: 46,
        left: 73,
        maxWidth: 360,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "keys_panel",
    chapterId: "keys",
    chapterTitleKey: "chapters.keys",
    poseKey: "char_excited",
    i18nKey: "steps.keys_panel",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
    props: [
      {
        assetKey: "tut_keys_page",
        top: 48,
        left: 73,
        maxWidth: 520,
        highlightGlow: true,
      },
    ],
  },

  // ─── CHAPTER 5: SETTINGS (LEFT TO RIGHT, WITH SUBSECTIONS) ──
  {
    id: "settings_overview",
    chapterId: "settings",
    chapterTitleKey: "chapters.settings",
    sectionId: "overview",
    sectionTitleKey: "sections.settings_overview",
    poseKey: "char_pointing_upper_right",
    i18nKey: "steps.settings_overview",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 23, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 420,
    props: [
      {
        assetKey: "tut_settings_overview",
        top: 48,
        left: 73,
        maxWidth: 560,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "settings_general_1",
    chapterId: "settings",
    chapterTitleKey: "chapters.settings",
    sectionId: "general",
    sectionTitleKey: "sections.settings_general",
    poseKey: "char_pointing_right",
    i18nKey: "steps.settings_general_1",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 410,
    props: [
      {
        assetKey: "tut_settings_general",
        top: 48,
        left: 73,
        maxWidth: 460,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "settings_general_2",
    chapterId: "settings",
    chapterTitleKey: "chapters.settings",
    sectionId: "general",
    sectionTitleKey: "sections.settings_general",
    poseKey: "char_idea",
    i18nKey: "steps.settings_general_2",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 410,
    props: [
      {
        assetKey: "tut_settings_general",
        top: 48,
        left: 73,
        maxWidth: 460,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "settings_drawer_1",
    chapterId: "settings",
    chapterTitleKey: "chapters.settings",
    sectionId: "drawer",
    sectionTitleKey: "sections.settings_drawer",
    poseKey: "char_pointing_right_v2",
    i18nKey: "steps.settings_drawer_1",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 410,
    props: [
      {
        assetKey: "tut_settings_drawer",
        top: 48,
        left: 73,
        maxWidth: 430,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "settings_drawer_2",
    chapterId: "settings",
    chapterTitleKey: "chapters.settings",
    sectionId: "drawer",
    sectionTitleKey: "sections.settings_drawer",
    poseKey: "char_thinking",
    i18nKey: "steps.settings_drawer_2",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 410,
    props: [
      {
        assetKey: "tut_settings_drawer",
        top: 48,
        left: 73,
        maxWidth: 430,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "settings_immersion_1",
    chapterId: "settings",
    chapterTitleKey: "chapters.settings",
    sectionId: "immersion",
    sectionTitleKey: "sections.settings_immersion",
    poseKey: "char_thinking2",
    i18nKey: "steps.settings_immersion_1",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 410,
    props: [
      {
        assetKey: "tut_settings_immersion",
        top: 48,
        left: 73,
        maxWidth: 420,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "settings_immersion_2",
    chapterId: "settings",
    chapterTitleKey: "chapters.settings",
    sectionId: "immersion",
    sectionTitleKey: "sections.settings_immersion",
    poseKey: "char_determined",
    i18nKey: "steps.settings_immersion_2",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 410,
    props: [
      {
        assetKey: "tut_settings_immersion",
        top: 48,
        left: 73,
        maxWidth: 420,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "settings_maps",
    chapterId: "settings",
    chapterTitleKey: "chapters.settings",
    sectionId: "maps",
    sectionTitleKey: "sections.settings_maps",
    poseKey: "char_excited",
    i18nKey: "steps.settings_maps",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 410,
    props: [
      {
        assetKey: "tut_settings_maps",
        top: 48,
        left: 73,
        maxWidth: 460,
        highlightGlow: true,
      },
    ],
  },
    {
        id: "settings_chat_1",
        chapterId: "settings",
        chapterTitleKey: "chapters.settings",
        sectionId: "chat",
        sectionTitleKey: "sections.settings_chat",
        poseKey: "char_pointing_upper_right",
        i18nKey: "steps.settings_chat_1",
        characterPos: {
            top: 62,
            left: 32
        },
        bubblePos: {
            top: 24,
            left: 32
        },
        bubbleTail: "tail-bottom",
        bubbleMaxWidth: 410,
        props: [
            {
                assetKey: "tut_settings_chat",
                top: 48,
                left: 73,
                maxWidth: 440,
                highlightGlow: true
            }
        ]
    },
    {
        id: "settings_chat_2",
        chapterId: "settings",
        chapterTitleKey: "chapters.settings",
        sectionId: "chat",
        sectionTitleKey: "sections.settings_chat",
        poseKey: "char_idea",
        i18nKey: "steps.settings_chat_2",
        characterPos: {
            top: 62,
            left: 32
        },
        bubblePos: {
            top: 23,
            left: 32
        },
        bubbleTail: "tail-bottom",
        bubbleMaxWidth: 420,
        props: [
            {
                assetKey: "tut_settings_chat",
                top: 48,
                left: 73,
                maxWidth: 440,
                highlightGlow: true
            }
        ]
    },
    {
        id: "settings_chat_3",
        chapterId: "settings",
        chapterTitleKey: "chapters.settings",
        sectionId: "chat",
        sectionTitleKey: "sections.settings_chat",
        poseKey: "char_excited",
        i18nKey: "steps.settings_chat_3",
        characterPos: {
            top: 62,
            left: 32
        },
        bubblePos: {
            top: 24,
            left: 32
        },
        bubbleTail: "tail-bottom",
        bubbleMaxWidth: 410,
        props: [
            {
                assetKey: "tut_settings_chat",
                top: 48,
                left: 73,
                maxWidth: 440,
                highlightGlow: true
            }
        ]
    },
    {
        id: "settings_chat_4",
        chapterId: "settings",
        chapterTitleKey: "chapters.settings",
        sectionId: "chat",
        sectionTitleKey: "sections.settings_chat",
        poseKey: "char_thinking",
        i18nKey: "steps.settings_chat_4",
        characterPos: {
            top: 62,
            left: 32
        },
        bubblePos: {
            top: 23,
            left: 32
        },
        bubbleTail: "tail-bottom",
        bubbleMaxWidth: 420,
        props: [
            {
                assetKey: "tut_settings_chat",
                top: 48,
                left: 73,
                maxWidth: 440,
                highlightGlow: true
            }
        ]
    },
    {
        id: "settings_chat_5",
        chapterId: "settings",
        chapterTitleKey: "chapters.settings",
        sectionId: "chat",
        sectionTitleKey: "sections.settings_chat",
        poseKey: "char_determined",
        i18nKey: "steps.settings_chat_5",
        characterPos: {
            top: 62,
            left: 32
        },
        bubblePos: {
            top: 23,
            left: 32
        },
        bubbleTail: "tail-bottom",
        bubbleMaxWidth: 420,
        props: [
            {
                assetKey: "tut_settings_chat_2",
                top: 48,
                left: 73,
                maxWidth: 480,
                highlightGlow: true
            }
        ]
    },
  {
    id: "settings_config_1",
    chapterId: "settings",
    chapterTitleKey: "chapters.settings",
    sectionId: "config",
    sectionTitleKey: "sections.settings_config",
    poseKey: "char_thinking",
    i18nKey: "steps.settings_config_1",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 410,
    props: [
      {
        assetKey: "tut_settings_config",
        top: 48,
        left: 73,
        maxWidth: 500,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "settings_config_2",
    chapterId: "settings",
    chapterTitleKey: "chapters.settings",
    sectionId: "config",
    sectionTitleKey: "sections.settings_config",
    poseKey: "char_idea",
    i18nKey: "steps.settings_config_2",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 410,
    props: [
      {
        assetKey: "tut_settings_config",
        top: 48,
        left: 73,
        maxWidth: 500,
        highlightGlow: true,
      },
    ],
  },

  // ─── CHAPTER 6: COMMANDS & HELP ─────────────────────────────
  {
    id: "cli_commands",
    chapterId: "reference",
    chapterTitleKey: "chapters.reference",
    poseKey: "char_idea",
    i18nKey: "steps.cli_commands",
    characterPos: { top: 62, left: 50 },
    bubblePos: { top: 28, left: 50 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 410,
  },
  {
    id: "help_screen",
    chapterId: "reference",
    chapterTitleKey: "chapters.reference",
    poseKey: "char_pointing_upper_right",
    i18nKey: "steps.help_screen",
    characterPos: { top: 62, left: 32 },
    bubblePos: { top: 24, left: 32 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 390,
    props: [
      {
        assetKey: "tut_drawer",
        top: 48,
        left: 73,
        maxWidth: 540,
        highlightGlow: true,
      },
    ],
  },
  {
    id: "goodbye",
    chapterId: "reference",
    chapterTitleKey: "chapters.reference",
    poseKey: "char_byebye",
    i18nKey: "steps.goodbye",
    characterPos: { top: 62, left: 50 },
    bubblePos: { top: 28, left: 50 },
    bubbleTail: "tail-bottom",
    bubbleMaxWidth: 400,
    isTerminal: true,
  },
];
