/**
 * CRABS Interactive Tutorial Module
 *
 * Manages the guided interactive walkthrough overlay hosted by Sin, including
 * chapter/section navigation, dynamic keybind and icon formatting, keyboard
 * controls, persisted progress, and interactive character skits.
 *
 * @module tutorial
 */

import {
  CRABS_Base,
  Assets,
  addAchievement,
  hasAchievement,
  flushDeferredChecklistNotifications,
} from "../base";
/**
 * CRABS Interactive Tutorial Module
 *
 * Manages the guided interactive walkthrough overlay hosted by Sin, including
 * chapter/section navigation, dynamic keybind and icon formatting, keyboard
 * controls, persisted progress, and interactive character skits.
 *
 * @module tutorial
 */

import { ModSDKModAPI } from "bondage-club-mod-sdk";
/**
 * CRABS Interactive Tutorial Module
 *
 * Manages the guided interactive walkthrough overlay hosted by Sin, including
 * chapter/section navigation, dynamic keybind and icon formatting, keyboard
 * controls, persisted progress, and interactive character skits.
 *
 * @module tutorial
 */

import { getKeybindString } from "../base/keybinds";
import DOMPurify from "dompurify";
import locales from "./i18n.json";
/**
 * CRABS Interactive Tutorial Module
 *
 * Manages the guided interactive walkthrough overlay hosted by Sin, including
 * chapter/section navigation, dynamic keybind and icon formatting, keyboard
 * controls, persisted progress, and interactive character skits.
 *
 * @module tutorial
 */

import { TUTORIAL_STEPS } from "./steps";
import "./templates/tutorial.css";
import tutorialTemplate from "./templates/tutorial.html";

type StepNavMode = "default" | "back" | "resume";

type SkitStage =
  | "none"
  | "chest"
  | "crotch"
  | "indignant"
  | "turned_upset"
  | "angry_exit";

type CharacterZone = "chest" | "crotch" | "butt" | "nose" | "body";

interface SkitPhrase {
  i18nKey: string;
  poseKey: string;
}

interface ActiveInsertSlide {
  text: string;
  poseKey: string;
  targetStepIndex: number | null;
  kind:
    | "backtrack"
    | "poke"
    | "skit"
    | "sore_resume"
    | "resume_seq"
    | "gang_dunce"
    | "sonic_chaos"
    | "bonk_rescue"
    | "blake_hug"
    | "whats_new_prompt"
    | "whats_new_intro"
    | "whats_new_changelog"
    | "whats_new_outro";
  showWhatsNewAction?: boolean;
  peekGang?: boolean;
  gangPoseKey?: string | null;
  speaker?: "sin" | "gang" | "sonic" | "blake" | "none";
}

interface ResumeSkitBeat {
  poseKey: string | string[];
  bank: keyof typeof SKIT_PHRASE_COUNTS;
}

const SPANK_RESUME_BEATS: ResumeSkitBeat[] = [
  { poseKey: "char_sore", bank: "sore_resume" },
  {
    poseKey: [
      "char_cough",
      "char_determined",
      "char_hands_on_hips",
      "char_arms_crossed",
    ],
    bank: "sore_recover",
  },
];

const NORMAL_RESUME_BEATS: ResumeSkitBeat[] = [
  {
    poseKey: [
      "char_very_excited",
      "char_curtsy",
      "char_hands_folded",
      "char_very_excited",
      "char_wink",
    ],
    bank: "resume_welcome",
  },
  { poseKey: ["char_thinking", "char_thinking2", "char_cough"], bank: "resume_where" },
];

const COMPLETED_RESUME_BEATS: ResumeSkitBeat[] = [
  {
    poseKey: [
      "char_very_excited",
      "char_curtsy",
      "char_very_excited",
      "char_curtsy",
      "char_wink",
    ],
    bank: "completed_resume",
  },
];

interface GangSkitBeat {
  speaker: "sin" | "gang" | "none";
  sinPose: string | string[];
  gangPose: string | null;
  i18nKey?: string;
  bank?: keyof typeof SKIT_PHRASE_COUNTS;
}

const GANG_DUNCE_BEATS: GangSkitBeat[] = [
  { speaker: "gang", sinPose: "char_confused", gangPose: "gang_neutral", i18nKey: "skits.gang_dunce_seq.0" },
  { speaker: "sin", sinPose: ["char_determined", "char_hands_on_hips"], gangPose: "gang_neutral", i18nKey: "skits.gang_dunce_seq.1" },
  { speaker: "gang", sinPose: ["char_determined", "char_hands_on_hips"], gangPose: "gang_neutral", i18nKey: "skits.gang_dunce_seq.2" },
  { speaker: "sin", sinPose: ["char_frustrated", "char_arms_crossed", "char_exasperated"], gangPose: "gang_neutral", i18nKey: "skits.gang_dunce_seq.3" },
  { speaker: "gang", sinPose: ["char_frustrated", "char_arms_crossed", "char_exasperated"], gangPose: "gang_smirk", i18nKey: "skits.gang_dunce_seq.4" },
  { speaker: "sin", sinPose: ["char_determined", "char_hands_on_hips", "char_determined", "char_hands_on_hips", "char_wink"], gangPose: null, i18nKey: "skits.gang_dunce_seq.5" },
  { speaker: "gang", sinPose: ["char_determined", "char_hands_on_hips"], gangPose: "gang_dunce", bank: "gang_dunce_snark" },
  { speaker: "sin", sinPose: ["char_thinking", "char_thinking2", "char_facepalm"], gangPose: "gang_dunce", bank: "sin_defuse" },
  { speaker: "gang", sinPose: "char_dunce_wyme", gangPose: "gang_smirk", i18nKey: "skits.gang_dunce_seq.8" },
  { speaker: "sin", sinPose: "char_dunce_wyme", gangPose: "gang_laughing", i18nKey: "skits.gang_dunce_seq.9" },
  { speaker: "gang", sinPose: "char_dunce_wyme", gangPose: "gang_laughing", i18nKey: "skits.gang_dunce_seq.10" },
  { speaker: "sin", sinPose: "char_dunce", gangPose: null, bank: "sin_dunce_sad" },
  { speaker: "sin", sinPose: "char_angry", gangPose: null, bank: "sin_dunce_yell" },
  { speaker: "sin", sinPose: ["char_cough", "char_thinking2", "char_facepalm"], gangPose: null, bank: "sin_dunce_resume" },
];

const GANG_TENDY_ALT_BEATS: GangSkitBeat[] = [
  ...GANG_DUNCE_BEATS.slice(0, 8),
  { speaker: "sin", sinPose: "char_defiant_coldstare", gangPose: "gang_dunce", i18nKey: "skits.gang_tendy_alt.0" },
  { speaker: "sin", sinPose: "char_defiant_sicem", gangPose: null, i18nKey: "skits.gang_tendy_alt.1" },
  { speaker: "none", sinPose: "tendy_idle", gangPose: null },
  { speaker: "gang", sinPose: "char_hands_on_hips", gangPose: "gang_run", i18nKey: "skits.gang_tendy_alt.2" },
  { speaker: "sin", sinPose: ["char_cough", "char_thinking2", "char_thinking"], gangPose: null, bank: "sin_dunce_resume" },
];

interface SonicSkitBeat {
  speaker: "sin" | "sonic" | "none";
  sinPose: string | string[];
  sonicPose: string | null;
  i18nKey?: string;
  bank?: keyof typeof SKIT_PHRASE_COUNTS;
}

const SONIC_CHAOS_BEATS: SonicSkitBeat[] = [
  { speaker: "sonic", sinPose: "char_confused", sonicPose: "sonic_determined", i18nKey: "skits.sonic_chaos_seq.0" },
  { speaker: "sonic", sinPose: "char_confused", sonicPose: "sonic_determined", i18nKey: "skits.sonic_chaos_seq.1" },
  { speaker: "sin", sinPose: ["char_frustrated", "char_exasperated", "char_facepalm"], sonicPose: "sonic_determined", i18nKey: "skits.sonic_chaos_seq.2" },
  { speaker: "sonic", sinPose: "char_confused", sonicPose: "sonic_smirk_catears", i18nKey: "skits.sonic_chaos_seq.3" },
  { speaker: "sin", sinPose: "char_eyeroll", sonicPose: "sonic_smirk_catears", i18nKey: "skits.sonic_chaos_seq.4" },
  { speaker: "sonic", sinPose: "char_catears_horrified", sonicPose: "sonic_determined", i18nKey: "skits.sonic_chaos_seq.5" },
  { speaker: "sonic", sinPose: "char_catears_horrified", sonicPose: "sonic_laughing_tears", i18nKey: "skits.sonic_chaos_seq.6" },
  { speaker: "sin", sinPose: "char_defiant_coldstare_catears", sonicPose: "sonic_laughing_tears", i18nKey: "skits.sonic_chaos_seq.7" },
  { speaker: "sin", sinPose: "char_defiant_sicem_catears", sonicPose: "sonic_scared", i18nKey: "skits.sonic_chaos_seq.8" },
  { speaker: "none", sinPose: "tendy_idle", sonicPose: null },
  { speaker: "sonic", sinPose: "char_defiant_sicem_catears", sonicPose: "sonic_run", i18nKey: "skits.sonic_chaos_seq.9" },
  { speaker: "sin", sinPose: ["char_cough", "char_thinking2", "char_exasperated"], sonicPose: null, bank: "sonic_chaos_resume" },
];

interface BlakeSkitBeat {
  speaker: "sin" | "blake";
  sinPose: string;
  blakePose: string | null;
  i18nKey: string;
}

const BLAKE_HUG_BEATS: BlakeSkitBeat[] = [
  { speaker: "blake", sinPose: "char_hands_folded", blakePose: "blake_excited", i18nKey: "skits.blake_hug_seq.0" },
  { speaker: "sin", sinPose: "char_confused", blakePose: "blake_excited", i18nKey: "skits.blake_hug_seq.1" },
  { speaker: "blake", sinPose: "char_confused", blakePose: "blake_hug", i18nKey: "skits.blake_hug_seq.2" },
  { speaker: "sin", sinPose: "sin_blake_hug", blakePose: null, i18nKey: "skits.blake_hug_seq.3" },
];

interface ZoneRect {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

interface PoseHotZones {
  chest?: ZoneRect;
  crotch?: ZoneRect;
  butt?: ZoneRect;
  nose?: ZoneRect;
}

const DEFAULT_STANDING_ZONES: PoseHotZones = {
  chest: { xMin: 0.39, xMax: 0.61, yMin: 0.44, yMax: 0.52 },
  crotch: { xMin: 0.41, xMax: 0.59, yMin: 0.58, yMax: 0.67 },
  nose: { xMin: 0.44, xMax: 0.56, yMin: 0.24, yMax: 0.31 },
};

const POSE_HOT_ZONES: Record<string, PoseHotZones> = {
  char_very_excited: {
    chest: { xMin: 0.38, xMax: 0.6, yMin: 0.45, yMax: 0.53 },
    crotch: { xMin: 0.4, xMax: 0.58, yMin: 0.59, yMax: 0.68 },
    nose: { xMin: 0.44, xMax: 0.56, yMin: 0.24, yMax: 0.31 },
  },
  char_byebye: {
    chest: { xMin: 0.38, xMax: 0.6, yMin: 0.45, yMax: 0.53 },
    crotch: { xMin: 0.4, xMax: 0.58, yMin: 0.59, yMax: 0.68 },
    nose: { xMin: 0.44, xMax: 0.56, yMin: 0.24, yMax: 0.31 },
  },
  char_pointing_right: {
    chest: { xMin: 0.28, xMax: 0.46, yMin: 0.44, yMax: 0.52 },
    crotch: { xMin: 0.29, xMax: 0.45, yMin: 0.58, yMax: 0.67 },
    nose: { xMin: 0.32, xMax: 0.43, yMin: 0.24, yMax: 0.31 },
  },
  char_pointing_right_v2: {
    chest: { xMin: 0.28, xMax: 0.46, yMin: 0.44, yMax: 0.52 },
    crotch: { xMin: 0.29, xMax: 0.45, yMin: 0.58, yMax: 0.67 },
    nose: { xMin: 0.32, xMax: 0.43, yMin: 0.24, yMax: 0.31 },
  },
  char_pointing_upper_right: {
    chest: { xMin: 0.31, xMax: 0.5, yMin: 0.44, yMax: 0.52 },
    crotch: { xMin: 0.32, xMax: 0.49, yMin: 0.58, yMax: 0.67 },
    nose: { xMin: 0.35, xMax: 0.46, yMin: 0.24, yMax: 0.31 },
  },
  char_pointing_left: {
    chest: { xMin: 0.46, xMax: 0.66, yMin: 0.44, yMax: 0.52 },
    crotch: { xMin: 0.48, xMax: 0.64, yMin: 0.58, yMax: 0.67 },
    nose: { xMin: 0.5, xMax: 0.62, yMin: 0.24, yMax: 0.31 },
  },
  char_pointing_down: {
    chest: { xMin: 0.39, xMax: 0.59, yMin: 0.43, yMax: 0.51 },
    crotch: { xMin: 0.4, xMax: 0.58, yMin: 0.57, yMax: 0.67 },
    nose: { xMin: 0.44, xMax: 0.56, yMin: 0.24, yMax: 0.31 },
  },
  char_turned_upset: {
    butt: { xMin: 0.42, xMax: 0.88, yMin: 0.58, yMax: 0.82 },
  },
};

const BACKTRACK_SKIT_BANK: SkitPhrase[] = [
  { i18nKey: "skits.backtrack.0", poseKey: "char_thinking" },
  { i18nKey: "skits.backtrack.1", poseKey: "char_hands_on_hips" },
  { i18nKey: "skits.backtrack.2", poseKey: "char_idea" },
  { i18nKey: "skits.backtrack.3", poseKey: "char_thinking2" },
  { i18nKey: "skits.backtrack.4", poseKey: "char_excited" },
];

const PROP_CLICK_POSES: string[] = [
  "char_pointing_right",
  "char_pointing_right_v2",
  "char_hands_on_hips",
  "char_excited",
  "char_idea",
  "char_thinking2",
  "char_wink",
];

const CRAMPED_IDLE_POSES: string[] = [
  "char_hands_folded",
  "char_hands_on_hips",
  "char_determined",
  "char_excited",
  "char_thinking2",
  "char_wink",
];

const CRAMPED_REPLACED_POSES = new Set([
  "char_pointing_right",
  "char_pointing_right_v2",
  "char_pointing_upper_right",
  "char_pointing_left",
]);

const SKIT_PHRASE_COUNTS = {
  poke_body: 5,
  poke_tickle: 5,
  nose_sneeze: 5,
  prop_click: 6,
  cramped_hide: 5,
  cramped_restore: 5,
  tiny_hide: 4,
  tiny_restore: 4,
  chest: 5,
  crotch: 5,
  repeat_no: 6,
  indignant: 5,
  turned_upset: 5,
  angry_exit: 4,
  sore_resume: 5,
  sore_recover: 4,
  resume_welcome: 4,
  resume_where: 4,
  completed_resume: 4,
  gang_dunce_snark: 5,
  sin_defuse: 5,
  sin_dunce_sad: 5,
  sin_dunce_yell: 3,
  sin_dunce_resume: 3,
  sonic_chaos_resume: 3,
  bonk_hit: 4,
  gang_bonk_run: 2,
  sonic_bonk_run: 2,
  gang_dunce_taunt: 4,
  sonic_kitty_taunt: 4,
  whats_new_prompt: 4,
  whats_new_intro: 4,
  whats_new_changelog: 2,
  whats_new_outro: 4,
} as const;

interface StoredTutorialState {
  stepIndex: number;
  completed: boolean;
  dismissed: boolean;
  forcedQuitBySpank?: boolean;
  knownStepIds?: string[];
  pendingWhatsNewIds?: string[];
}

/**
 * Interactive tutorial controller and UI overlay manager.
 *
 * @extends CRABS_Base
 */
export class Tutorial extends CRABS_Base {
  private static activeInstance: Tutorial | null = null;
  private boundKeyHandler: ((e: KeyboardEvent) => void) | null = null;
  private boundResizeHandler: (() => void) | null = null;
  private resizeDebounceTimer: number | null = null;

  private static readonly STORAGE_KEY = "CRABS_TutorialState";
  private static readonly CRAMPED_WIDTH_PX = 800;
  private static readonly TINY_WIDTH_PX = 220;
  private static readonly TINY_HEIGHT_PX = 280;

  private state: StoredTutorialState = {
    stepIndex: 0,
    completed: false,
    dismissed: false,
  };

  private lastMode: StepNavMode = "default";

  private activeInsert: ActiveInsertSlide | null = null;
  private skitStage: SkitStage = "none";
  private consecutiveBacks: number = 0;
  private gangBeatIndex: number = 0;
  private gangReturnStepIndex: number = 0;
  private activeGangBeats: GangSkitBeat[] = GANG_DUNCE_BEATS;
  private rapidNextCount: number = 0;
  private lastNextTime: number = 0;
  private sonicBeatIndex: number = 0;
  private sonicReturnStepIndex: number = 0;
  private bonkTroublemaker: "gang" | "sonic" = "gang";
  private bonkBeatIndex: number = 0;
  private bonkReturnStepIndex: number = 0;
  private hasTriggeredGangThisVisit: boolean = false;
  private hasTriggeredSonicThisVisit: boolean = false;
  private hasTriggeredBlakeThisVisit: boolean = false;
  private blakeBeatIndex: number = 0;
  private blakeReturnStepIndex: number = 0;
  private blakeEndJoin: boolean = false;
  private navCooldownActive: boolean = false;
  private navCooldownTimer: number | null = null;
  private resumeBeats: ResumeSkitBeat[] = [];
  private resumeBeatIndex: number = 0;
  private resumeReturnStepIndex: number = 0;
  private lastBacktrackIdx: number = -1;
  private lastPhraseByBank: Record<string, number> = {};
  private isSidebarOpen: boolean = false;
  private isCrampedMode: boolean = false;
  private isTinyMode: boolean = false;
  private showRecoverAnim: boolean = false;
  private whatsNewSteps: TutorialStep[] = [];
  private whatsNewIndex: number = -1;
  private simulatedWhatsNewIds: Set<string> | null = null;

  /**
   * Creates the Tutorial module instance and restores saved progress.
   *
   * @param {ModSDKModAPI} CRABS - The registered CRABS ModSDK API instance.
   */
  constructor(CRABS: ModSDKModAPI) {
    super(CRABS, "tutorial", locales);
    Tutorial.activeInstance = this;
    this.loadState();
  }

  /**
   * Launches the tutorial overlay from anywhere in CRABS.
   *
   * @param {boolean} [forceRestart=false] - Whether to restart from step 0.
   * @returns {void}
   */
  public static launch(forceRestart: boolean = false): void {
    Tutorial.activeInstance?.startTutorial(forceRestart);
  }

  /**
   * Loads persisted tutorial state from localStorage, resetting if corrupt.
   *
   * @returns {void}
   */
  private loadState(): void {
    const raw = localStorage.getItem(Tutorial.STORAGE_KEY);
    if (raw) {
      try {
        this.state = JSON.parse(raw);
      } catch {
        this.resetState();
      }
    }
  }

  /**
   * Persists the current tutorial state to localStorage.
   *
   * @returns {void}
   */
  private saveState(): void {
    if (this.simulatedWhatsNewIds !== null) return;
    localStorage.setItem(Tutorial.STORAGE_KEY, JSON.stringify(this.state));
  }

  /**
   * Compares `TUTORIAL_STEPS` against `knownStepIds` to detect any newly added slides
   * since the user's previous visit and queues them into `pendingWhatsNewIds`.
   *
   * @returns {void}
   */
  private syncNewSlides(): void {
    const currentIds = TUTORIAL_STEPS.filter((s) => !s.isTerminal).map(
      (s) => s.id,
    );
    const isReturningUser = Boolean(
      this.state.completed ||
      this.state.dismissed ||
      (this.state.knownStepIds && this.state.knownStepIds.length > 0),
    );

    if (!isReturningUser) {
      this.state.knownStepIds = currentIds;
      this.state.pendingWhatsNewIds = [];
      return;
    }

    if (!Array.isArray(this.state.knownStepIds)) {
      // Migrate pre-tracking returning users: baseline current slides so future additions are detected.
      this.state.knownStepIds = currentIds;
      this.state.pendingWhatsNewIds = Array.isArray(
        this.state.pendingWhatsNewIds,
      )
        ? this.state.pendingWhatsNewIds.filter((id) => currentIds.includes(id))
        : [];
      return;
    }

    const knownSet = new Set(this.state.knownStepIds);
    const newlyAdded = currentIds.filter((id) => !knownSet.has(id));
    const existingPending = (this.state.pendingWhatsNewIds || []).filter((id) =>
      currentIds.includes(id),
    );
    const mergedSet = new Set([...existingPending, ...newlyAdded]);
    this.state.pendingWhatsNewIds = currentIds.filter((id) =>
      mergedSet.has(id),
    );
    this.state.knownStepIds = currentIds;
  }

  /**
   * Returns ordered non-terminal tutorial slides currently queued as What's New.
   *
   * @returns {TutorialStep[]} Unseen new slides (or simulated slides during a simulation run).
   */
  private getActiveWhatsNewSteps(): TutorialStep[] {
    const targetIds =
      this.simulatedWhatsNewIds ?? new Set(this.state.pendingWhatsNewIds || []);
    if (targetIds.size === 0) return [];
    return TUTORIAL_STEPS.filter((s) => !s.isTerminal && targetIds.has(s.id));
  }

  /**
   * Marks a tutorial step ID as seen so it no longer appears in What's New.
   *
   * @param {string} stepId - Tutorial step ID just viewed by the user.
   * @returns {void}
   */
  private markWhatsNewStepSeen(stepId: string): void {
    if (this.simulatedWhatsNewIds !== null) return;
    if (!this.state.pendingWhatsNewIds?.includes(stepId)) return;
    this.state.pendingWhatsNewIds = this.state.pendingWhatsNewIds.filter(
      (id) => id !== stepId,
    );
    this.saveState();
  }

  /**
   * Starts a non-destructive in-game simulation of the returning-user What's New flow.
   *
   * @returns {void}
   */
  public startWhatsNewSimulation(): void {
    const sampleIds = ["music_player", "hover_focus", "map_keys"].filter((id) =>
      TUTORIAL_STEPS.some((s) => s.id === id && !s.isTerminal),
    );
    if (sampleIds.length === 0 && TUTORIAL_STEPS.length > 0) {
      sampleIds.push(TUTORIAL_STEPS[0].id);
    }
    this.simulatedWhatsNewIds = new Set(sampleIds);
    this.startTutorial(false);
  }

  /**
   * Launches the separate What's New mini-tour starting with Sin's natural transition beat.
   *
   * @returns {void}
   */
  private startWhatsNewTour(): void {
    const steps = this.getActiveWhatsNewSteps();
    if (steps.length === 0) return;

    this.whatsNewSteps = steps;
    this.whatsNewIndex = -1;
    this.skitStage = "none";
    this.consecutiveBacks = 0;
    this.rapidNextCount = 0;
    this.activeInsert = {
      text: this.pickSkitPhrase("whats_new_intro"),
      poseKey: this.pickRandomPose([
        "char_very_excited",
        "char_excited",
        "char_curtsy",
        "char_wink",
      ]),
      targetStepIndex: null,
      kind: "whats_new_intro",
    };
    this.render();
  }

  /**
   * Resets tutorial progress back to the initial state and saves it.
   *
   * @returns {void}
   */
  public resetState(): void {
    this.state = {
      stepIndex: 0,
      completed: false,
      dismissed: false,
    };
    this.saveState();
  }

  /**
   * Starts or resumes the tutorial overlay.
   *
   * @param {boolean} [forceRestart=false] - Whether to reset progress to step 0.
   * @returns {void}
   */
  public startTutorial(forceRestart: boolean = false): void {
    this.loadState();
    const hasViewedBefore = Boolean(
      this.state.completed ||
      this.state.dismissed ||
      (Array.isArray(this.state.knownStepIds) &&
        this.state.knownStepIds.length > 0),
    );
    if (this.simulatedWhatsNewIds === null) {
      this.syncNewSlides();
    }
    const wasSpankedOut = Boolean(this.state.forcedQuitBySpank);
    const wasCompleted = Boolean(this.state.completed);
    const isSimulation = this.simulatedWhatsNewIds !== null;
    const isResuming =
      !forceRestart && (isSimulation || (this.state.dismissed && !wasCompleted));

    this.skitStage = "none";
    this.whatsNewSteps = [];
    this.whatsNewIndex = -1;
    this.consecutiveBacks = 0;
    this.gangBeatIndex = 0;
    this.rapidNextCount = 0;
    this.lastNextTime = 0;
    this.sonicBeatIndex = 0;
    this.hasTriggeredGangThisVisit = false;
    this.hasTriggeredSonicThisVisit = false;
    this.hasTriggeredBlakeThisVisit = false;
    this.blakeBeatIndex = 0;
    this.blakeEndJoin = false;
    this.clearNavCooldown();
    this.isSidebarOpen = false;
    const vp = this.getViewportFlags();
    this.isCrampedMode = vp.cramped;
    this.isTinyMode = vp.tiny;
    this.showRecoverAnim = false;

    const hasWhatsNew = !forceRestart && this.getActiveWhatsNewSteps().length > 0;

    if (forceRestart) {
      this.state.stepIndex = 0;
      this.state.completed = false;
      this.state.dismissed = false;
      this.lastMode = "default";
    } else if ((wasCompleted || isSimulation) && !wasSpankedOut) {
      const postIntroIdx = Math.max(
        0,
        TUTORIAL_STEPS.findIndex((s) => s.id === "tutorial_guide_close"),
      );
      this.state.stepIndex = postIntroIdx;
      this.state.completed = false;
      this.state.dismissed = false;
      this.lastMode = "default";
      this.saveState();
      if (hasWhatsNew) {
        this.activeInsert = {
          text: this.pickSkitPhrase("whats_new_prompt"),
          poseKey: this.pickRandomPose([
            "char_very_excited",
            "char_curtsy",
            "char_wink",
          ]),
          targetStepIndex: postIntroIdx,
          kind: "whats_new_prompt",
          showWhatsNewAction: true,
        };
        this.render();
      } else {
        this.startResumeSequence(COMPLETED_RESUME_BEATS, postIntroIdx);
      }
      return;
    } else if (wasCompleted) {
      this.state.stepIndex = 0;
      this.state.completed = false;
      this.state.dismissed = false;
      this.lastMode = "default";
    } else if (isResuming) {
      this.lastMode = "resume";
      this.state.dismissed = false;
    } else {
      this.lastMode = "default";
    }

    if (wasSpankedOut) {
      this.state.forcedQuitBySpank = false;
      this.saveState();
      this.startResumeSequence(SPANK_RESUME_BEATS, this.state.stepIndex);
      return;
    }

    if (isResuming) {
      this.saveState();
      if (hasWhatsNew) {
        this.activeInsert = {
          text: this.pickSkitPhrase("whats_new_prompt"),
          poseKey: this.pickRandomPose([
            "char_very_excited",
            "char_curtsy",
            "char_wink",
          ]),
          targetStepIndex: this.state.stepIndex,
          kind: "whats_new_prompt",
          showWhatsNewAction: true,
        };
        this.render();
      } else {
        this.startResumeSequence(NORMAL_RESUME_BEATS, this.state.stepIndex);
      }
      return;
    }

    if (!forceRestart && hasViewedBefore && hasWhatsNew) {
      this.saveState();
      this.activeInsert = {
        text: this.pickSkitPhrase("whats_new_prompt"),
        poseKey: this.pickRandomPose([
          "char_very_excited",
          "char_curtsy",
          "char_wink",
        ]),
        targetStepIndex: this.state.stepIndex,
        kind: "whats_new_prompt",
        showWhatsNewAction: true,
      };
      this.render();
      return;
    }

    this.activeInsert = null;
    this.saveState();
    this.render();
  }

  /**
   * Starts a multi-beat resume transition sequence before returning to a step.
   *
   * @param {ResumeSkitBeat[]} beats - Ordered beats to play during resume.
   * @param {number} targetStepIndex - Step index to display after the sequence.
   * @returns {void}
   */
  private startResumeSequence(
    beats: ResumeSkitBeat[],
    targetStepIndex: number,
  ): void {
    this.resumeBeats = beats;
    this.resumeBeatIndex = 0;
    this.resumeReturnStepIndex = targetStepIndex;
    this.renderResumeBeat(0);
  }

  /**
   * Resolves a single pose key or picks one at random from an array of pose keys.
   *
   * @param {string | string[]} poseOrList - Single pose key or candidate pose keys.
   * @returns {string} Selected pose key.
   */
  private pickRandomPose(poseOrList: string | string[]): string {
    if (typeof poseOrList === "string") return poseOrList;
    return poseOrList[Math.floor(Math.random() * poseOrList.length)] || "char_determined";
  }

  /**
   * Forces the throat-clearing cough pose when Sin's line starts with "Ahem" (or its translations).
   *
   * @param {"sin" | "gang" | undefined} speaker - Active speaker for the beat.
   * @param {string} text - Resolved dialogue line.
   * @param {string} fallbackPose - Default pose key when not overridden.
   * @returns {string} Pose key to display.
   */
  private resolveSkitPose(
    speaker: ActiveInsertSlide["speaker"],
    text: string,
    fallbackPose: string,
  ): string {
    if (
      speaker === "sin" &&
      /^(ahem\b|ähem\b|hum\b|кхм\b|咳咳)/i.test(text.trim())
    ) {
      return "char_cough";
    }
    return fallbackPose;
  }

  /**
   * Renders a single beat of the active resume transition sequence.
   *
   * @param {number} beatIdx - Zero-based index into `resumeBeats`.
   * @returns {void}
   */
  private renderResumeBeat(beatIdx: number): void {
    const beat = this.resumeBeats[beatIdx];
    if (!beat) return;

    const text = this.pickSkitPhrase(beat.bank);
    this.activeInsert = {
      text,
      poseKey: this.resolveSkitPose(
        "sin",
        text,
        this.pickRandomPose(beat.poseKey),
      ),
      targetStepIndex: this.resumeReturnStepIndex,
      kind: "resume_seq",
    };
    this.render();
  }

  /**
   * Advances to the next resume transition beat or returns to the saved step.
   *
   * @returns {void}
   */
  private advanceResumeSequence(): void {
    this.resumeBeatIndex++;
    if (this.resumeBeatIndex < this.resumeBeats.length) {
      this.renderResumeBeat(this.resumeBeatIndex);
      return;
    }

    this.state.stepIndex = this.resumeReturnStepIndex;
    this.activeInsert = null;
    this.skitStage = "none";
    this.consecutiveBacks = 0;
    this.saveState();
    this.render();
  }

  /**
   * Selects a non-repeating backtrack insert line and pose before returning to a step.
   *
   * @param {number} targetStepIndex - Step index to navigate to after the insert.
   * @param {boolean} [peekGang=false] - Whether Gang should peek around the corner.
   * @returns {ActiveInsertSlide} The constructed insert slide descriptor.
   */
  private pickBacktrackSkit(
    targetStepIndex: number,
    peekGang: boolean = false,
  ): ActiveInsertSlide {
    let idx = Math.floor(Math.random() * BACKTRACK_SKIT_BANK.length);
    if (BACKTRACK_SKIT_BANK.length > 1 && idx === this.lastBacktrackIdx) {
      idx = (idx + 1) % BACKTRACK_SKIT_BANK.length;
    }
    this.lastBacktrackIdx = idx;
    const entry = BACKTRACK_SKIT_BANK[idx];
    return {
      text: this.t(entry.i18nKey),
      poseKey: entry.poseKey,
      targetStepIndex,
      kind: "backtrack",
      peekGang,
    };
  }

  /**
   * Renders a specific beat of the Gang dunce-cap skit sequence.
   *
   * @param {number} beatIdx - Zero-based index into GANG_DUNCE_BEATS.
   * @returns {void}
   */
  private renderGangDunceBeat(beatIdx: number): void {
    const beat = this.activeGangBeats[beatIdx];
    if (!beat) return;

    if (
      this.activeGangBeats === GANG_DUNCE_BEATS &&
      beatIdx === GANG_DUNCE_BEATS.length - 1
    ) {
      // type sin.1337 in the secret checklist page to earn a special unique achievement!
      addAchievement("dunce", { defer: true });
    }

    const text = beat.bank
      ? this.pickSkitPhrase(beat.bank)
      : beat.i18nKey
        ? this.t(beat.i18nKey)
        : "";

    this.activeInsert = {
      text,
      poseKey: this.resolveSkitPose(
        beat.speaker,
        text,
        this.pickRandomPose(beat.sinPose),
      ),
      gangPoseKey: beat.gangPose,
      speaker: beat.speaker,
      targetStepIndex: this.gangReturnStepIndex,
      kind: "gang_dunce",
    };
    this.render();
  }

  /**
   * Disables Back and Next navigation briefly when a surprise skit starts so the user
   * sees the opening beat before advancing.
   *
   * @param {number} [durationMs=1200] - Cooldown duration in milliseconds.
   * @returns {void}
   */
  private startNavCooldown(durationMs: number = 1200): void {
    this.clearNavCooldown();
    this.navCooldownActive = true;
    this.navCooldownTimer = window.setTimeout(() => {
      this.navCooldownTimer = null;
      this.navCooldownActive = false;
      this.syncNavButtonsState();
    }, durationMs);
  }

  /**
   * Clears any pending navigation cooldown timer and resets the cooldown flag.
   *
   * @returns {void}
   */
  private clearNavCooldown(): void {
    if (this.navCooldownTimer !== null) {
      window.clearTimeout(this.navCooldownTimer);
      this.navCooldownTimer = null;
    }
    this.navCooldownActive = false;
  }

  /**
   * Updates the disabled state of Back and Next buttons based on step position and cooldown.
   *
   * @param {HTMLElement | null} [root] - Optional root container holding the nav buttons.
   * @returns {void}
   */
  private syncNavButtonsState(root?: HTMLElement | null): void {
    const scope = root || document;
    const isFirst = this.activeInsert === null && this.state.stepIndex === 0;
    const prevBtn = scope.querySelector(
      "#CRABS_tut_btn_prev",
    ) as HTMLButtonElement | null;
    const nextBtn = scope.querySelector(
      "#CRABS_tut_btn_next",
    ) as HTMLButtonElement | null;
    if (prevBtn) prevBtn.disabled = this.navCooldownActive || isFirst;
    if (nextBtn) nextBtn.disabled = this.navCooldownActive;
  }

  /**
   * Starts the Gang dunce-cap skit and stores the step index to return to afterward.
   *
   * @param {number} targetStepIndex - Step index to resume once the skit finishes.
   * @returns {void}
   */
  private startGangDunceSkit(targetStepIndex: number): void {
    this.hasTriggeredGangThisVisit = true;
    this.activeGangBeats =
      hasAchievement("dunce") && !this.isCrampedMode && Math.random() < 0.4
        ? GANG_TENDY_ALT_BEATS
        : GANG_DUNCE_BEATS;
    this.gangBeatIndex = 0;
    this.gangReturnStepIndex = targetStepIndex;
    this.startNavCooldown();
    this.renderGangDunceBeat(0);
  }

  /**
   * Renders a specific beat of the Sonic cat-ears chaos skit sequence.
   *
   * @param {number} beatIdx - Zero-based index into SONIC_CHAOS_BEATS.
   * @returns {void}
   */
  private renderSonicChaosBeat(beatIdx: number): void {
    const beat = SONIC_CHAOS_BEATS[beatIdx];
    if (!beat) return;

    if (beatIdx === SONIC_CHAOS_BEATS.length - 1) {
      addAchievement("speed_demon", { defer: true });
    }

    const text = beat.bank
      ? this.pickSkitPhrase(beat.bank)
      : beat.i18nKey
        ? this.t(beat.i18nKey)
        : "";

    this.activeInsert = {
      text,
      poseKey: this.resolveSkitPose(
        beat.speaker === "none" ? undefined : beat.speaker,
        text,
        this.pickRandomPose(beat.sinPose),
      ),
      gangPoseKey: beat.sonicPose,
      speaker: beat.speaker,
      targetStepIndex: this.sonicReturnStepIndex,
      kind: "sonic_chaos",
    };
    this.render();
  }

  /**
   * Starts the Sonic fast-forward chaos skit and stores the step index to return to afterward.
   *
   * @param {number} targetStepIndex - Step index to resume once the skit finishes.
   * @returns {void}
   */
  private startSonicChaosSkit(targetStepIndex: number): void {
    this.hasTriggeredSonicThisVisit = true;
    this.sonicBeatIndex = 0;
    this.sonicReturnStepIndex = targetStepIndex;
    this.startNavCooldown();
    this.renderSonicChaosBeat(0);
  }

  /**
   * Renders a specific beat of the companion bonk-and-rescue alternate ending.
   *
   * @param {number} beatIdx - Zero-based index into the 4-beat rescue sequence.
   * @returns {void}
   */
  private renderBonkRescueBeat(beatIdx: number): void {
    const troublemaker = this.bonkTroublemaker;
    let text = "";
    let sinPose = "char_confused";
    let companionPose: string | null = null;
    let speaker: "sin" | "gang" | "sonic" = "sin";

    if (beatIdx === 0) {
      text = this.pickSkitPhrase("bonk_hit");
      sinPose = "char_confused";
      companionPose = troublemaker === "gang" ? "gang_bonked" : "sonic_bonked";
      speaker = troublemaker;
    } else if (beatIdx === 1) {
      text = this.pickSkitPhrase(
        troublemaker === "gang" ? "gang_bonk_run" : "sonic_bonk_run",
      );
      sinPose = "char_hands_on_hips";
      companionPose =
        troublemaker === "gang"
          ? "gang_angry_runaway"
          : "sonic_nofair_runaway";
      speaker = troublemaker;
    } else if (beatIdx === 2) {
      text = this.t("skits.sin_hero_thanks.0");
      sinPose = this.pickRandomPose([
        "char_very_excited",
        "char_excited",
        "char_curtsy",
      ]);
      companionPose = null;
      speaker = "sin";
    } else {
      text = this.t("skits.sin_hero_kiss.0");
      sinPose = "char_blowkiss";
      companionPose = null;
      speaker = "sin";
    }

    this.activeInsert = {
      text,
      poseKey: sinPose,
      gangPoseKey: companionPose,
      speaker,
      targetStepIndex: this.bonkReturnStepIndex,
      kind: "bonk_rescue",
    };
    this.render();
  }

  /**
   * Interrupts an active Gang or Sonic skit when the player bonks the troublemaker.
   *
   * @param {"gang" | "sonic"} troublemaker - Which companion was bonked.
   * @param {number} returnStepIndex - Step index to resume once the rescue sequence finishes.
   * @returns {void}
   */
  private startBonkRescueSkit(
    troublemaker: "gang" | "sonic",
    returnStepIndex: number,
  ): void {
    addAchievement("my_hero", { defer: true });
    this.bonkTroublemaker = troublemaker;
    this.bonkBeatIndex = 0;
    this.bonkReturnStepIndex = returnStepIndex;
    this.renderBonkRescueBeat(0);
  }

  /**
   * Makes Gang or Sonic taunt the player if clicked after they have already
   * completed their prank on Sin.
   *
   * @param {"gang" | "sonic"} troublemaker - Which companion was clicked.
   * @returns {void}
   */
  private triggerCompanionTaunt(troublemaker: "gang" | "sonic"): void {
    if (!this.activeInsert) return;
    this.activeInsert = {
      ...this.activeInsert,
      speaker: troublemaker,
      text: this.pickSkitPhrase(
        troublemaker === "gang" ? "gang_dunce_taunt" : "sonic_kitty_taunt",
      ),
    };
    this.render();
  }

  /**
   * Picks a localized skit phrase from a phrase bank without repeating the last pick.
   *
   * @param {keyof typeof SKIT_PHRASE_COUNTS} bank - Phrase bank key under skits.*.
   * @returns {string} The localized phrase string.
   */
  private pickSkitPhrase(bank: keyof typeof SKIT_PHRASE_COUNTS): string {
    const count = SKIT_PHRASE_COUNTS[bank];
    let idx = Math.floor(Math.random() * count);
    if (count > 1 && idx === this.lastPhraseByBank[bank]) {
      idx = (idx + 1) % count;
    }
    this.lastPhraseByBank[bank] = idx;
    return this.t(`skits.${bank}.${idx}`);
  }

  /**
   * Checks whether normalized coordinates fall inside an optional bounding rectangle.
   *
   * @param {number} relX - Normalized X coordinate in [0, 1].
   * @param {number} relY - Normalized Y coordinate in [0, 1].
   * @param {ZoneRect} [rect] - Normalized bounding box to test against.
   * @returns {boolean} True if the point is inside the rectangle.
   */
  private inRect(relX: number, relY: number, rect?: ZoneRect): boolean {
    if (!rect) return false;
    return (
      relX >= rect.xMin &&
      relX <= rect.xMax &&
      relY >= rect.yMin &&
      relY <= rect.yMax
    );
  }

  /**
   * Returns the asset pose key currently displayed for Sin.
   *
   * @returns {string} The active pose asset key.
   */
  private getCurrentPoseKey(): string {
    if (this.activeInsert) return this.activeInsert.poseKey;
    const rawPose =
      TUTORIAL_STEPS[this.state.stepIndex]?.poseKey || "char_pointing_right";
    if (this.isCrampedMode && CRAMPED_REPLACED_POSES.has(rawPose)) {
      return CRAMPED_IDLE_POSES[
        this.state.stepIndex % CRAMPED_IDLE_POSES.length
      ];
    }
    return rawPose;
  }

  /**
   * Maps a mouse click on the character sprite to a hotzone for the active pose.
   *
   * @param {MouseEvent} e - The mouse click event on the character wrapper.
   * @param {HTMLImageElement} img - The rendered character sprite image element.
   * @returns {CharacterZone} The detected zone identifier.
   */
  private detectCharacterZone(
    e: MouseEvent,
    img: HTMLImageElement,
  ): CharacterZone {
    const rect = img.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return "body";

    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    const poseKey = this.getCurrentPoseKey();
    const zones = POSE_HOT_ZONES[poseKey] || DEFAULT_STANDING_ZONES;

    if (this.skitStage === "turned_upset") {
      return this.inRect(relX, relY, zones.butt) ? "butt" : "body";
    }

    if (this.skitStage === "none" && this.inRect(relX, relY, zones.nose)) {
      return "nose";
    }
    if (this.inRect(relX, relY, zones.chest)) return "chest";
    if (this.inRect(relX, relY, zones.crotch)) return "crotch";
    return "body";
  }

  /**
   * Handles clicks on the character sprite, advancing skits or ending terminal slides.
   *
   * @param {MouseEvent} e - The mouse click event.
   * @returns {void}
   */
  private onCharacterClick(e: MouseEvent): void {
    const img = (e.currentTarget as HTMLElement)?.querySelector("img");
    if (!img) return;

    const currentStep = TUTORIAL_STEPS[this.state.stepIndex];
    if (!this.activeInsert && currentStep?.isTerminal) {
      this.state.completed = true;
      this.saveState();
      this.destroy();
      return;
    }

    if (this.activeInsert?.kind === "gang_dunce") {
      if (this.activeInsert.speaker === "none") {
        this.advanceGangDunceSkit();
      }
      return;
    }

    if (this.activeInsert?.kind === "sonic_chaos") {
      if (this.activeInsert.speaker === "none") {
        this.advanceSonicChaosSkit();
      }
      return;
    }

    if (this.activeInsert?.kind === "bonk_rescue") {
      return;
    }

    if (this.skitStage === "angry_exit") {
      this.skitStage = "none";
      this.activeInsert = null;
      this.destroy();
      return;
    }

    const zone = this.detectCharacterZone(e, img);

    // Active chest/crotch skit stage
    if (this.skitStage === "chest" || this.skitStage === "crotch") {
      if (zone === this.skitStage) {
        const poseKey =
          this.skitStage === "chest" ? "char_frustrated" : "char_embarrassed";
        this.activeInsert = {
          text: this.pickSkitPhrase("repeat_no"),
          poseKey,
          targetStepIndex: null,
          kind: "skit",
        };
        this.render();
        return;
      }

      const opposite = this.skitStage === "chest" ? "crotch" : "chest";
      if (zone === opposite) {
        this.skitStage = "indignant";
        this.activeInsert = {
          text: this.pickSkitPhrase("indignant"),
          poseKey: "char_indignant",
          targetStepIndex: null,
          kind: "skit",
        };
        this.render();
        return;
      }

      // Clicking elsewhere on her body cancels the skit
      this.skitStage = "none";
      this.activeInsert = null;
      this.render();
      return;
    }

    if (this.skitStage === "indignant") {
      this.skitStage = "turned_upset";
      this.activeInsert = {
        text: this.pickSkitPhrase("turned_upset"),
        poseKey: "char_turned_upset",
        targetStepIndex: null,
        kind: "skit",
      };
      this.render();
      return;
    }

    if (this.skitStage === "turned_upset") {
      if (zone === "butt") {
        const beltNum = Math.floor(Math.random() * 4) + 1;
        const soundPath = `Audio/Belt${beltNum}.mp3`;
        const globalWin = window;
        if (typeof globalWin.AudioPlayInstantSound === "function") {
          globalWin.AudioPlayInstantSound(soundPath);
        } else {
          new Audio(soundPath).play().catch(() => {});
        }

        this.skitStage = "angry_exit";
        this.state.forcedQuitBySpank = true;
        this.state.dismissed = true;
        // type sin.1337 in the secret checklist page to earn a special unique achievement!
        addAchievement("flunk_out", { defer: true });
        this.saveState();
        this.activeInsert = {
          text: this.pickSkitPhrase("angry_exit"),
          poseKey: "char_angry",
          targetStepIndex: null,
          kind: "skit",
        };
        this.render();
        return;
      }

      this.skitStage = "none";
      this.activeInsert = null;
      this.render();
      return;
    }

    // Nose boop easter egg (always interrupts with a cute sneeze)
    if (zone === "nose") {
      this.skitStage = "none";
      this.activeInsert = {
        text: this.pickSkitPhrase("nose_sneeze"),
        poseKey: "char_sneeze",
        targetStepIndex: null,
        kind: "poke",
      };
      this.render();
      return;
    }

    // Starting from normal tutorial (or backtrack/poke)
    if (zone === "chest") {
      this.skitStage = "chest";
      this.activeInsert = {
        text: this.pickSkitPhrase("chest"),
        poseKey: "char_frustrated",
        targetStepIndex: null,
        kind: "skit",
      };
      this.render();
      return;
    }

    if (zone === "crotch") {
      this.skitStage = "crotch";
      this.activeInsert = {
        text: this.pickSkitPhrase("crotch"),
        poseKey: "char_embarrassed",
        targetStepIndex: null,
        kind: "skit",
      };
      this.render();
      return;
    }

    // Full-body poke easter egg (always responds with funny dialogue, never advances tutorial)
    const useTickle = Math.random() < 0.5;
    this.activeInsert = {
      text: this.pickSkitPhrase(useTickle ? "poke_tickle" : "poke_body"),
      poseKey: useTickle
        ? "char_tickle"
        : this.pickRandomPose(["char_frustrated", "char_arms_crossed"]),
      targetStepIndex: null,
      kind: "poke",
    };
    this.render();
  }

  /**
   * Handles clicks on non-interactive tutorial prop screenshots with playful quips.
   *
   * @returns {void}
   */
  private onPropClick(): void {
    if (
      this.activeInsert?.kind === "gang_dunce" ||
      this.activeInsert?.kind === "sonic_chaos" ||
      this.activeInsert?.kind === "bonk_rescue" ||
      this.activeInsert?.kind === "blake_hug" ||
      this.skitStage === "angry_exit"
    ) {
      return;
    }

    this.skitStage = "none";
    this.activeInsert = {
      text: this.pickSkitPhrase("prop_click"),
      poseKey: this.pickRandomPose(PROP_CLICK_POSES),
      targetStepIndex: null,
      kind: "poke",
    };
    this.render();
  }

  private static readonly MUSIC_ICON_DATA_URI =
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
    );

  /**
   * Substitutes dynamic keybind placeholders and inline asset icons in dialogue HTML.
   *
   * @param {string} text - Raw localized dialogue string.
   * @returns {string} Dialogue string with placeholders expanded.
   */
  private formatDialogue(text: string): string {
    const drawerBind = getKeybindString(
      "crabs_drawer_toggle",
      "CTRL + ALT + D",
    );
    const branch =
      typeof __BRANCH__ !== "undefined" && __BRANCH__ !== "Test"
        ? __BRANCH__
        : "Main";
    const changelogUrl = `https://github.com/sin-1337/CRABS/blob/${branch}/changelog.md`;
    const expanded = text
      .replace(/\{\{drawerBind\}\}/g, drawerBind)
      .replace(
        /\{\{changelog:([^}]+)\}\}/g,
        `<a href="${changelogUrl}" target="_blank" rel="noopener noreferrer" class="CRABS_tut_changelog_link">$1</a>`,
      )
      .replace(
        /\[\[([^\]]+)\]\]/g,
        '<span class="CRABS_tut_ui_ref">$1</span>',
      )
      .replace(/\{\{icon:([a-zA-Z0-9_]+)\}\}/g, (_, key: string) => {
        if (key === "music") {
          return `<img src="${Tutorial.MUSIC_ICON_DATA_URI}" class="CRABS_tut_inline_icon" alt="music" >`;
        }
        const isStatusIcon = /^(gag|blind|deaf)/.test(key);
        return Assets.printimage({
          key: key as any,
          css_class_override: isStatusIcon
            ? "CRABS_tut_inline_icon CRABS_tut_inline_icon_status"
            : "CRABS_tut_inline_icon",
          tooltip_override: false,
          alt_override: key,
        });
      });

    // Keep each inline icon glued to the preceding label/word and trailing punctuation
    return expanded.replace(
      /(<span class="CRABS_tut_ui_ref">[^<]+<\/span>|[^\s<>]{1,24})[ \t]+(<img\b[^>]*CRABS_tut_inline_icon[^>]*>[.,;:!?)]*)/g,
      '<span class="CRABS_tut_icon_pair">$1 $2</span>',
    );
  }

  /**
   * Resolves the appropriate dialogue variant (default, back, or resume) for a step.
   *
   * @param {TutorialStep} step - The tutorial step being rendered.
   * @returns {string} Formatted dialogue HTML for the step.
   */
  private getStepDialogue(step: TutorialStep): string {
    const base = step.i18nKey;
    const tryVariant = (variant: string): string => {
      const key = `${base}.${variant}`;
      const val = this.t(key);
      if (!val || val === key || val === `tutorial.${key}`) return "";
      return val;
    };

    let text = "";
    if (this.lastMode === "back") {
      text = tryVariant("back");
    }
    if (!text && this.lastMode === "resume") {
      text = tryVariant("resume");
    }
    if (!text && window.innerWidth <= 1360) {
      text = tryVariant("compact");
    }
    if (!text) {
      text = this.t(`${base}.default`);
    }

    return this.formatDialogue(text);
  }

  /**
   * Builds the HTML for the chapter and subsection jump sidebar.
   *
   * @param {TutorialStep} currentStep - The currently active tutorial step.
   * @returns {string} HTML markup for the sidebar buttons.
   */
  private buildChapterSidebar(currentStep: TutorialStep): string {
    const seenChapters = new Set<string>();
    const seenSections = new Set<string>();
    let html = "";

    TUTORIAL_STEPS.forEach((step, index) => {
      // Ensure step belongs to a chapter before generating a sidebar entry
      if (
        step.chapterId &&
        step.chapterTitleKey &&
        !seenChapters.has(step.chapterId)
      ) {
        seenChapters.add(step.chapterId);
        const isActive =
          step.chapterId === currentStep.chapterId ? "active" : "";
        const label = this.t(step.chapterTitleKey);

        html += `
          <button class="CRABS_tut_chapter_item ${isActive}" data-jump-step="${index}">
            ${label}
          </button>
        `;
      }

      if (step.sectionId && step.sectionTitleKey) {
        const sectionKey = `${step.chapterId || ""}:${step.sectionId}`;
        if (!seenSections.has(sectionKey)) {
          seenSections.add(sectionKey);
          const isSubActive =
            step.sectionId === currentStep.sectionId &&
            step.chapterId === currentStep.chapterId
              ? "active"
              : "";
          const subLabel = this.t(step.sectionTitleKey);

          html += `
            <button class="CRABS_tut_chapter_item CRABS_tut_subchapter_item ${isSubActive}" data-jump-step="${index}">
              ${subLabel}
            </button>
          `;
        }
      }
    });

    return html;
  }

  /**
   * Builds the HTML for all visual reference props attached to a tutorial step.
   *
   * @param {TutorialStep} step - The tutorial step whose props should be rendered.
   * @returns {string} HTML markup for the prop items.
   */
  private buildPropsHtml(step: TutorialStep): string {
    if (!Array.isArray(step.props) || step.props.length === 0) {
      return "";
    }

    return step.props
      .map((prop) => {
        let imageHtml = "";

        if (prop.assetKey) {
          imageHtml = Assets.printimage({
            key: prop.assetKey as any,
            css_class_override: "CRABS_tut_prop_img",
          });
        } else if (prop.imageSrc) {
          imageHtml = `<img src="${prop.imageSrc}" class="CRABS_tut_prop_img" alt="Tutorial reference" />`;
        }

        const glowClass = prop.highlightGlow ? "glow" : "";
        const customClass = prop.cssClass || "";
        const maxPropW = prop.maxWidth
          ? `--prop-max-w: ${prop.maxWidth}px;`
          : "";

        return `
          <div class="CRABS_tut_prop_item ${glowClass} ${customClass}" 
               style="top: ${prop.top}%; left: ${prop.left}%; ${maxPropW}">
            ${imageHtml}
          </div>
        `;
      })
      .join("");
  }

  /**
   * Renders or updates the full-screen tutorial overlay for the current step or insert.
   *
   * @returns {void}
   */
  public render(): void {
    const inWhatsNewTour = this.whatsNewSteps.length > 0;
    const inWhatsNewSlide =
      inWhatsNewTour &&
      this.whatsNewIndex >= 0 &&
      this.whatsNewIndex < this.whatsNewSteps.length &&
      this.activeInsert === null;

    let step = inWhatsNewSlide
      ? this.whatsNewSteps[this.whatsNewIndex]
      : TUTORIAL_STEPS[this.state.stepIndex];

    // Failsafe: If cache points to a step that no longer exists, reset it
    if (!step) {
      console.warn(
        `[CRABS Tutorial] Step ${this.state.stepIndex} not found. Resetting state.`,
      );
      this.resetState();
      step = TUTORIAL_STEPS[this.state.stepIndex];
      if (!step) return; // Abort completely if TUTORIAL_STEPS is empty
    }

    if (this.activeInsert === null) {
      this.markWhatsNewStepSeen(step.id);
    }

    const isInsert = this.activeInsert !== null;
    const isGangDunce = this.activeInsert?.kind === "gang_dunce";
    const isSonicChaos = this.activeInsert?.kind === "sonic_chaos";
    const isBonkRescue = this.activeInsert?.kind === "bonk_rescue";
    const isBlakeHug = this.activeInsert?.kind === "blake_hug";
    const isBlakeGoodbye =
      !isInsert &&
      !inWhatsNewTour &&
      step.id === "goodbye" &&
      this.blakeEndJoin;
    const isDuoSkit =
      isGangDunce || isSonicChaos || isBonkRescue || isBlakeHug || isBlakeGoodbye;
    const isTendyScare =
      (isGangDunce || isSonicChaos) &&
      this.activeInsert?.poseKey === "tendy_idle" &&
      this.activeInsert?.speaker === "none";
    const isTendyEdgeRun =
      this.activeInsert?.gangPoseKey === "gang_run" ||
      this.activeInsert?.gangPoseKey === "sonic_run";
    const isTendyChase = (isGangDunce || isSonicChaos) && isTendyEdgeRun;
    const isCenteredInsert =
      this.activeInsert?.kind === "backtrack" ||
      this.activeInsert?.kind === "sore_resume" ||
      this.activeInsert?.kind === "resume_seq" ||
      this.activeInsert?.kind === "whats_new_prompt" ||
      this.activeInsert?.kind === "whats_new_intro" ||
      this.activeInsert?.kind === "whats_new_changelog" ||
      this.activeInsert?.kind === "whats_new_outro" ||
      this.activeInsert?.poseKey === "char_whisper" ||
      isTendyScare;
    const isPeekGang = Boolean(this.activeInsert?.peekGang);
    const hasCompanionOnStage =
      (isDuoSkit && Boolean(this.activeInsert?.gangPoseKey)) || isBlakeGoodbye;
    const companionSpeaking =
      isDuoSkit &&
      (this.activeInsert?.speaker === "gang" ||
        this.activeInsert?.speaker === "sonic" ||
        this.activeInsert?.speaker === "blake");
    const bothSpeaking = isBlakeGoodbye;
    const silentBeat = this.activeInsert?.speaker === "none";
    const isAngryExit = this.skitStage === "angry_exit";
    const isFirst = inWhatsNewTour
      ? this.whatsNewIndex <= -1
      : !isInsert && this.state.stepIndex === 0;
    const isLast =
      isAngryExit ||
      this.activeInsert?.kind === "whats_new_outro" ||
      (!inWhatsNewTour &&
        !isInsert &&
        this.state.stepIndex === TUTORIAL_STEPS.length - 1);
    const maxW =
      isCenteredInsert || isDuoSkit
        ? "380px"
        : step.bubbleMaxWidth
          ? `${step.bubbleMaxWidth}px`
          : "360px";

    const hasStepProps = Boolean(step.props?.length);
    const useCrampedLayout =
      this.isCrampedMode && (isInsert || hasStepProps);

    const char1Left = isTendyScare
      ? 50
      : isTendyChase
        ? 28
        : isDuoSkit
          ? hasCompanionOnStage
            ? 36
            : 50
          : isCenteredInsert || useCrampedLayout
            ? 50
            : step.characterPos.left;
    const char1Top = isTendyScare
      ? 52
      : isDuoSkit || isCenteredInsert || useCrampedLayout
        ? 62
        : step.characterPos.top;
    const bubble1Left = isDuoSkit
      ? hasCompanionOnStage
        ? 36
        : 50
      : isCenteredInsert || useCrampedLayout
        ? 50
        : step.bubblePos.left;
    const bubble1Top =
      isDuoSkit || isCenteredInsert || useCrampedLayout
        ? 26
        : step.bubblePos.top;

    const formattedText = isInsert
      ? this.formatDialogue(this.activeInsert!.text)
      : this.getStepDialogue(step);

    const char2Visible = isPeekGang || hasCompanionOnStage;
    const char2Pose = isPeekGang
      ? "gang_around_corner"
      : isBlakeGoodbye
        ? "blake_byebye"
        : this.activeInsert?.gangPoseKey || "gang_neutral";
    const isCompanionEdgeRun =
      char2Pose === "gang_run" ||
      char2Pose === "sonic_run" ||
      char2Pose === "gang_angry_runaway" ||
      char2Pose === "sonic_nofair_runaway";
    const isCompanionClickable =
      (isGangDunce || isSonicChaos) &&
      hasCompanionOnStage &&
      !isTendyEdgeRun &&
      !silentBeat;

    const playRecoverAnim = this.showRecoverAnim;
    this.showRecoverAnim = false;
    const isTiny = this.isTinyMode;
    const baseCharExtraClass = isTendyScare
      ? "CRABS_tut_tendy_jumpscare"
      : isInsert &&
          (this.activeInsert!.poseKey === "char_dunce" ||
            this.activeInsert!.poseKey === "char_dunce_wyme")
        ? "CRABS_tut_character_dunce"
        : "";
    const charExtraClass = [
      baseCharExtraClass,
      playRecoverAnim && !isTiny ? "CRABS_tut_character_recover" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const templateVars: Record<string, string> = {
      sidebarTitle: this.t("headers.chapters"),
      chapterItems: this.buildChapterSidebar(step),
      dialogueText: isTiny
        ? silentBeat
          ? ""
          : formattedText
        : (!bothSpeaking && companionSpeaking) || silentBeat
          ? ""
          : formattedText,
      bubbleDisplay: isTiny
        ? silentBeat
          ? "none"
          : "block"
        : (!bothSpeaking && companionSpeaking) || silentBeat
          ? "none"
          : "block",
      whatsNewBtnDisplay:
        this.activeInsert?.kind === "whats_new_prompt" &&
        this.activeInsert?.showWhatsNewAction
          ? "flex"
          : "none",
      whatsNewBtnLabel: this.t("controls.see_whats_new", {
        count: String(this.getActiveWhatsNewSteps().length),
      }),
      stepCounter: inWhatsNewTour
        ? inWhatsNewSlide
          ? `${this.whatsNewIndex + 1} / ${this.whatsNewSteps.length}`
          : this.t("controls.whats_new_counter")
        : isInsert
          ? `-- / ${TUTORIAL_STEPS.length}`
          : `${this.state.stepIndex + 1} / ${TUTORIAL_STEPS.length}`,
      prevLabel: this.t("controls.prev"),
      nextLabel: isLast ? this.t("controls.finish") : this.t("controls.next"),
      closeTooltip: this.t("controls.close"),
      closeIcon: Assets.printimage({
        key: "close",
        css_class_override: "CRABS_icon",
        tooltip_override: false,
      }),
      characterImage: isTiny
        ? ""
        : Assets.printimage({
            key: this.getCurrentPoseKey() as any,
          }),
      charDisplay: isTiny ? "none" : "block",
      charExtraClass,
      charTop: `${char1Top}`,
      charLeft: `${char1Left}`,
      bubbleTop: isTiny ? "45" : `${bubble1Top}`,
      bubbleLeft: isTiny ? "50" : `${bubble1Left}`,
      bubbleTailClass: isTiny
        ? "tail-none"
        : isCenteredInsert || isDuoSkit || useCrampedLayout
          ? "tail-bottom"
          : step.bubbleTail,
      bubbleMaxWidth: maxW,
      char2Display: !isTiny && char2Visible ? "block" : "none",
      char2ExtraClass: [
        isPeekGang || isCompanionEdgeRun ? "CRABS_tut_character_peek" : "",
        isCompanionClickable ? "CRABS_tut_character_clickable" : "",
      ]
        .filter(Boolean)
        .join(" "),
      char2Top: `${isPeekGang ? 56 : 62}`,
      char2Left: `${isPeekGang ? 95 : 64}`,
      character2Image:
        !isTiny && char2Visible ? Assets.printimage({ key: char2Pose as any }) : "",
      char3Display: !isTiny && isTendyChase ? "block" : "none",
      char3ExtraClass: isTendyChase ? "CRABS_tut_tendy_chase" : "",
      char3Top: "54",
      char3Left: "56",
      character3Image:
        !isTiny && isTendyChase ? Assets.printimage({ key: "tendy_idle" }) : "",
      bubble2Display:
        !isTiny && (companionSpeaking || bothSpeaking) && !silentBeat
          ? "block"
          : "none",
      bubble2Top: isCompanionEdgeRun ? "38" : "26",
      bubble2Left: isCompanionEdgeRun ? "84" : "64",
      bubble2TailClass: isCompanionEdgeRun ? "tail-right" : "tail-bottom",
      bubble2MaxWidth: "380px",
      dialogue2Text:
        !isTiny && (companionSpeaking || bothSpeaking) && !silentBeat
          ? bothSpeaking
            ? this.t("skits.blake_hug_seq.4")
            : formattedText
          : "",
      propsContainer:
        isTiny || isCenteredInsert || isDuoSkit || this.isCrampedMode
          ? ""
          : this.buildPropsHtml(step),
    };

    const compiledHtml = this.template(tutorialTemplate, templateVars, false);

    let container = document.getElementById("CRABS_Tutorial_Container");
    if (!container) {
      container = document.createElement("div");
      container.id = "CRABS_Tutorial_Container";
      document.body.appendChild(container);
    }

    container.innerHTML = DOMPurify.sanitize(compiledHtml, {
      USE_PROFILES: { html: true },
      ADD_ATTR: ["target", "rel"],
    });

    this.buildui(undefined, undefined, container);
    this.syncSidebarState(container);

    const charEl = container.querySelector(
      "#CRABS_tut_character",
    ) as HTMLElement | null;
    if (charEl) {
      charEl.addEventListener("click", (e) => this.onCharacterClick(e));
    }

    const canBonkCompanion =
      (isGangDunce &&
        this.gangBeatIndex <
          (this.activeGangBeats === GANG_TENDY_ALT_BEATS ? 9 : 8)) ||
      (isSonicChaos && this.sonicBeatIndex < 5);

    const char2El = container.querySelector(
      "#CRABS_tut_character_2",
    ) as HTMLElement | null;
    if (char2El && isCompanionClickable) {
      char2El.addEventListener("click", () => {
        if (canBonkCompanion) {
          this.startBonkRescueSkit(
            isSonicChaos ? "sonic" : "gang",
            isSonicChaos ? this.sonicReturnStepIndex : this.gangReturnStepIndex,
          );
        } else {
          this.triggerCompanionTaunt(isSonicChaos ? "sonic" : "gang");
        }
      });
    }

    container.querySelectorAll(".CRABS_tut_prop_item").forEach((propEl) => {
      propEl.addEventListener("click", () => this.onPropClick());
    });

    this.syncNavButtonsState(container);
  }

  /**
   * Injects tutorial DOM markup and binds button and keyboard navigation handlers.
   *
   * @param {string} [output] - Rendered HTML string to inject.
   * @param {string} [elementId] - Target container element ID.
   * @param {HTMLElement} [root] - Root container element for event delegation.
   * @returns {void}
   */
  public override buildui(
    output?: string,
    elementId?: string,
    root?: HTMLElement,
  ): void {
    super.buildui(output, elementId, root);

    this.attachEvent(
      "CRABS_tut_btn_next",
      () => this.onNext(),
      undefined,
      undefined,
      "click",
      "id",
      root,
    );

    this.attachEvent(
      "CRABS_tut_btn_prev",
      () => this.onPrev(),
      undefined,
      undefined,
      "click",
      "id",
      root,
    );

    this.attachEvent(
      "CRABS_tut_btn_close",
      () => this.onDismiss(),
      undefined,
      undefined,
      "click",
      "id",
      root,
    );

    this.attachEvent(
      "CRABS_tut_btn_whatsnew",
      () => this.startWhatsNewTour(),
      undefined,
      undefined,
      "click",
      "id",
      root,
    );

    this.attachEvent(
      "CRABS_tut_btn_menu",
      () => {
        this.isSidebarOpen = !this.isSidebarOpen;
        this.syncSidebarState(root);
      },
      undefined,
      undefined,
      "click",
      "id",
      root,
    );

    const backdrop = (root || document).querySelector(".CRABS_tut_backdrop");
    backdrop?.addEventListener("click", () => {
      if (this.isSidebarOpen) {
        this.isSidebarOpen = false;
        this.syncSidebarState(root);
      }
    });

    this.attachEvent(
      "CRABS_tut_chapter_item",
      (jumpIndex: string) => {
        const idx = parseInt(jumpIndex, 10);
        if (!isNaN(idx) && idx >= 0 && idx < TUTORIAL_STEPS.length) {
          this.isSidebarOpen = false;
          this.whatsNewSteps = [];
          this.whatsNewIndex = -1;
          this.activeInsert = null;
          this.skitStage = "none";
          this.consecutiveBacks = 0;
          this.lastMode = "default";
          this.state.stepIndex = idx;
          this.saveState();
          this.render();
        }
      },
      "jumpStep",
      undefined,
      "click",
      "class",
      root,
    );

    // Remove any previous listener to avoid stacking on re-renders
    if (this.boundKeyHandler) {
      window.removeEventListener("keydown", this.boundKeyHandler, true);
    }

    // Capture Escape and Left/Right arrow keys for tutorial navigation
    this.boundKeyHandler = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.code === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        this.onDismiss();
      } else if (e.key === "ArrowRight" || e.code === "ArrowRight") {
        e.preventDefault();
        e.stopPropagation();
        this.onNext();
      } else if (e.key === "ArrowLeft" || e.code === "ArrowLeft") {
        e.preventDefault();
        e.stopPropagation();
        this.onPrev();
      }
    };

    window.addEventListener("keydown", this.boundKeyHandler, true);

    if (this.boundResizeHandler) {
      window.removeEventListener("resize", this.boundResizeHandler);
    }
    this.boundResizeHandler = () => {
      if (this.resizeDebounceTimer !== null) {
        window.clearTimeout(this.resizeDebounceTimer);
      }
      this.resizeDebounceTimer = window.setTimeout(() => {
        this.resizeDebounceTimer = null;
        this.handleViewportResize();
      }, 350);
    };
    window.addEventListener("resize", this.boundResizeHandler);
  }

  /**
   * Computes whether the current viewport hides props (cramped) or hides character sprites (tiny).
   *
   * @returns {{ cramped: boolean; tiny: boolean }} Viewport layout flags.
   */
  private getViewportFlags(): { cramped: boolean; tiny: boolean } {
    const tiny =
      window.innerWidth <= Tutorial.TINY_WIDTH_PX ||
      window.innerHeight <= Tutorial.TINY_HEIGHT_PX;
    const cramped = tiny || window.innerWidth <= Tutorial.CRAMPED_WIDTH_PX;
    return { cramped, tiny };
  }

  /**
   * Returns whether the current viewport has enough space for two-character skits.
   */
  private canFitDuoSkit(): boolean {
    return (
      !this.isTinyMode &&
      window.innerWidth >= 300 &&
      window.innerHeight >= 320
    );
  }

  /**
   * Handles viewport width/height crossing the cramped-props or tiny-character thresholds
   * in a single buffered transition so jumping across both never triggers two back-to-back skits.
   *
   * @returns {void}
   */
  private handleViewportResize(): void {
    const { cramped: nowCramped, tiny: nowTiny } = this.getViewportFlags();
    const prevCramped = this.isCrampedMode;
    const prevTiny = this.isTinyMode;
    if (nowCramped === prevCramped && nowTiny === prevTiny) return;

    this.isCrampedMode = nowCramped;
    this.isTinyMode = nowTiny;

    if (
      this.activeInsert?.kind === "gang_dunce" ||
      this.activeInsert?.kind === "sonic_chaos" ||
      this.activeInsert?.kind === "bonk_rescue" ||
      this.activeInsert?.kind === "blake_hug" ||
      this.skitStage === "angry_exit"
    ) {
      this.render();
      return;
    }

    this.skitStage = "none";

    if (nowTiny !== prevTiny) {
      if (!nowTiny) {
        this.showRecoverAnim = true;
      }
      this.activeInsert = {
        text: this.pickSkitPhrase(nowTiny ? "tiny_hide" : "tiny_restore"),
        poseKey: this.pickRandomPose(
          nowTiny
            ? ["char_confused", "char_exasperated", "char_arms_crossed"]
            : ["char_very_excited", "char_excited", "char_curtsy", "char_wink"],
        ),
        targetStepIndex: null,
        kind: "poke",
      };
      this.render();
      return;
    }

    this.activeInsert = {
      text: this.pickSkitPhrase(
        nowCramped ? "cramped_hide" : "cramped_restore",
      ),
      poseKey: this.pickRandomPose(
        nowCramped
          ? [
              "char_confused",
              "char_thinking2",
              "char_arms_crossed",
              "char_exasperated",
            ]
          : ["char_very_excited", "char_excited", "char_idea", "char_wink"],
      ),
      targetStepIndex: null,
      kind: "poke",
    };
    this.render();
  }

  /**
   * Synchronizes the mobile/narrow-viewport chapter drawer open class and ARIA state.
   *
   * @param {HTMLElement | null} [root] - Optional root container holding the overlay.
   * @returns {void}
   */
  private syncSidebarState(root?: HTMLElement | null): void {
    const scope = root || document;
    const overlay = scope.querySelector("#CRABS_Tutorial_Overlay");
    overlay?.classList.toggle("sidebar-open", this.isSidebarOpen);
    const menuBtn = scope.querySelector("#CRABS_tut_btn_menu");
    menuBtn?.setAttribute("aria-expanded", String(this.isSidebarOpen));
  }

  /**
   * Advances the Gang dunce-cap skit to the next beat or resumes the tutorial.
   *
   * @returns {void}
   */
  private advanceGangDunceSkit(): void {
    this.gangBeatIndex++;
    if (this.gangBeatIndex < this.activeGangBeats.length) {
      this.renderGangDunceBeat(this.gangBeatIndex);
      return;
    }

    this.state.stepIndex = this.gangReturnStepIndex;
    this.activeInsert = null;
    this.skitStage = "none";
    this.consecutiveBacks = 0;
    this.lastMode = "default";
    this.saveState();
    this.render();
  }

  /**
   * Advances the Sonic cat-ears chaos skit to the next beat or resumes the tutorial.
   *
   * @returns {void}
   */
  private advanceSonicChaosSkit(): void {
    this.sonicBeatIndex++;
    if (this.sonicBeatIndex < SONIC_CHAOS_BEATS.length) {
      this.renderSonicChaosBeat(this.sonicBeatIndex);
      return;
    }

    this.state.stepIndex = this.sonicReturnStepIndex;
    this.activeInsert = null;
    this.skitStage = "none";
    this.rapidNextCount = 0;
    this.lastNextTime = 0;
    this.lastMode = "default";
    this.saveState();
    this.render();
  }

  /**
   * Advances the companion bonk-and-rescue ending to the next beat or resumes the tutorial.
   *
   * @returns {void}
   */
  private advanceBonkRescueSkit(): void {
    this.bonkBeatIndex++;
    if (this.bonkBeatIndex < 4) {
      this.renderBonkRescueBeat(this.bonkBeatIndex);
      return;
    }

    this.state.stepIndex = this.bonkReturnStepIndex;
    this.activeInsert = null;
    this.skitStage = "none";
    this.consecutiveBacks = 0;
    this.rapidNextCount = 0;
    this.lastNextTime = 0;
    this.lastMode = "default";
    this.saveState();
    this.render();
  }

  /**
   * Renders a specific beat of the Blake hug skit sequence.
   *
   * @param {number} beatIdx - Zero-based index into BLAKE_HUG_BEATS.
   * @returns {void}
   */
  private renderBlakeHugBeat(beatIdx: number): void {
    const beat = BLAKE_HUG_BEATS[beatIdx];
    if (!beat) return;

    this.activeInsert = {
      text: this.t(beat.i18nKey),
      poseKey: beat.sinPose,
      gangPoseKey: beat.blakePose,
      speaker: beat.speaker,
      targetStepIndex: this.blakeReturnStepIndex,
      kind: "blake_hug",
    };
    this.render();
  }

  /**
   * Starts the random Blake hug skit before the final goodbye slide.
   *
   * @param {number} targetStepIndex - Step index of the final goodbye slide.
   * @returns {void}
   */
  private startBlakeHugSkit(targetStepIndex: number): void {
    this.hasTriggeredBlakeThisVisit = true;
    this.blakeEndJoin = true;
    this.blakeBeatIndex = 0;
    this.blakeReturnStepIndex = targetStepIndex;
    this.startNavCooldown();
    this.renderBlakeHugBeat(0);
  }

  /**
   * Advances the Blake hug skit to the next beat or transitions to the final goodbye slide.
   *
   * @returns {void}
   */
  private advanceBlakeHugSkit(): void {
    this.blakeBeatIndex++;
    if (this.blakeBeatIndex < BLAKE_HUG_BEATS.length) {
      this.renderBlakeHugBeat(this.blakeBeatIndex);
      return;
    }

    this.state.stepIndex = this.blakeReturnStepIndex;
    this.activeInsert = null;
    this.skitStage = "none";
    this.lastMode = "default";
    this.saveState();
    this.render();
  }

  /**
   * Advances to the next tutorial step, insert target, or exits on completion.
   *
   * @returns {void}
   */
  private onNext(): void {
    if (this.navCooldownActive) return;

    if (this.skitStage === "angry_exit") {
      this.skitStage = "none";
      this.activeInsert = null;
      this.consecutiveBacks = 0;
      this.destroy();
      return;
    }

    if (this.activeInsert?.kind === "gang_dunce") {
      this.advanceGangDunceSkit();
      return;
    }

    if (this.activeInsert?.kind === "sonic_chaos") {
      this.advanceSonicChaosSkit();
      return;
    }

    if (this.activeInsert?.kind === "bonk_rescue") {
      this.advanceBonkRescueSkit();
      return;
    }

    if (this.activeInsert?.kind === "blake_hug") {
      this.advanceBlakeHugSkit();
      return;
    }

    if (this.activeInsert?.kind === "whats_new_outro") {
      this.whatsNewSteps = [];
      this.whatsNewIndex = -1;
      this.activeInsert = null;
      this.destroy();
      return;
    }

    if (
      this.whatsNewSteps.length > 0 &&
      !this.activeInsert?.kind?.startsWith("poke")
    ) {
      this.whatsNewIndex++;
      if (this.whatsNewIndex < this.whatsNewSteps.length) {
        this.activeInsert = null;
        this.render();
      } else if (this.whatsNewIndex === this.whatsNewSteps.length) {
        this.activeInsert = {
          text: this.pickSkitPhrase("whats_new_changelog"),
          poseKey: this.pickRandomPose([
            "char_idea",
            "char_hands_folded",
            "char_wink",
          ]),
          targetStepIndex: null,
          kind: "whats_new_changelog",
        };
        this.render();
      } else {
        this.activeInsert = {
          text: this.pickSkitPhrase("whats_new_outro"),
          poseKey: this.pickRandomPose([
            "char_very_excited",
            "char_curtsy",
            "char_wink",
            "char_byebye",
          ]),
          targetStepIndex: null,
          kind: "whats_new_outro",
        };
        this.render();
      }
      return;
    }

    if (this.activeInsert?.kind === "resume_seq") {
      this.advanceResumeSequence();
      return;
    }

    if (this.activeInsert) {
      const wasBacktrack = this.activeInsert.kind === "backtrack";
      const wasWhatsNewPrompt = this.activeInsert.kind === "whats_new_prompt";
      if (wasWhatsNewPrompt && this.simulatedWhatsNewIds === null) {
        this.state.pendingWhatsNewIds = [];
      }
      const targetIdx = this.activeInsert.targetStepIndex;
      if (
        targetIdx !== null &&
        TUTORIAL_STEPS[targetIdx]?.id === "goodbye" &&
        !this.hasTriggeredBlakeThisVisit &&
        this.canFitDuoSkit() &&
        Math.random() < 0.35
      ) {
        this.activeInsert = null;
        this.skitStage = "none";
        if (!wasBacktrack) {
          this.consecutiveBacks = 0;
        }
        this.startBlakeHugSkit(targetIdx);
        return;
      }
      if (targetIdx !== null) {
        this.state.stepIndex = targetIdx;
      }
      this.activeInsert = null;
      this.skitStage = "none";
      if (!wasBacktrack) {
        this.consecutiveBacks = 0;
      }
      this.lastMode = "default";
      this.saveState();
      this.render();
      return;
    }

    this.consecutiveBacks = 0;
    if (this.state.stepIndex < TUTORIAL_STEPS.length - 1) {
      const now = Date.now();
      this.rapidNextCount =
        now - this.lastNextTime <= 500 ? this.rapidNextCount + 1 : 1;
      this.lastNextTime = now;

      const targetIdx = this.state.stepIndex + 1;
      const alreadyEarnedSonic = hasAchievement("speed_demon");
      if (
        this.rapidNextCount >= 5 &&
        !this.hasTriggeredSonicThisVisit &&
        this.canFitDuoSkit()
      ) {
        const triggerChance = alreadyEarnedSonic
          ? Math.min(0.9, 0.3 + (this.rapidNextCount - 5) * 0.15)
          : 1.0;
        if (Math.random() < triggerChance) {
          this.rapidNextCount = 0;
          this.startSonicChaosSkit(targetIdx);
          return;
        }
      }

      if (TUTORIAL_STEPS[this.state.stepIndex]?.id === "help_screen") {
        this.activeInsert = {
          text: this.t("skits.help_checklist_secret.0"),
          poseKey: "char_whisper",
          targetStepIndex: targetIdx,
          kind: "skit",
        };
        this.render();
        return;
      }

      if (
        TUTORIAL_STEPS[targetIdx]?.id === "goodbye" &&
        !this.hasTriggeredBlakeThisVisit &&
        this.canFitDuoSkit() &&
        Math.random() < 0.35
      ) {
        this.startBlakeHugSkit(targetIdx);
        return;
      }

      this.state.stepIndex = targetIdx;
      this.lastMode = "default";
      this.saveState();
      this.render();
    } else {
      this.state.completed = true;
      this.saveState();
      this.destroy();
    }
  }

  /**
   * Navigates back to the previous step, triggering backtrack or dunce skits.
   *
   * @returns {void}
   */
  private onPrev(): void {
    if (this.navCooldownActive) return;

    if (this.skitStage === "angry_exit") {
      this.skitStage = "none";
      this.activeInsert = null;
      this.consecutiveBacks = 0;
      this.destroy();
      return;
    }

    if (this.activeInsert?.kind === "gang_dunce") {
      this.advanceGangDunceSkit();
      return;
    }

    if (this.activeInsert?.kind === "sonic_chaos") {
      this.advanceSonicChaosSkit();
      return;
    }

    if (this.activeInsert?.kind === "bonk_rescue") {
      this.advanceBonkRescueSkit();
      return;
    }

    if (this.activeInsert?.kind === "blake_hug") {
      this.advanceBlakeHugSkit();
      return;
    }

    if (
      this.whatsNewSteps.length > 0 &&
      !this.activeInsert?.kind?.startsWith("poke")
    ) {
      if (this.whatsNewIndex > -1) {
        this.whatsNewIndex--;
        if (this.whatsNewIndex === -1) {
          this.activeInsert = {
            text: this.pickSkitPhrase("whats_new_intro"),
            poseKey: this.pickRandomPose([
              "char_very_excited",
              "char_excited",
              "char_curtsy",
              "char_wink",
            ]),
            targetStepIndex: null,
            kind: "whats_new_intro",
          };
          this.render();
        } else if (this.whatsNewIndex === this.whatsNewSteps.length) {
          this.activeInsert = {
            text: this.pickSkitPhrase("whats_new_changelog"),
            poseKey: this.pickRandomPose([
              "char_idea",
              "char_hands_folded",
              "char_wink",
            ]),
            targetStepIndex: null,
            kind: "whats_new_changelog",
          };
          this.render();
        } else {
          this.activeInsert = null;
          this.render();
        }
      }
      return;
    }

    if (this.activeInsert?.kind === "resume_seq") {
      this.advanceResumeSequence();
      return;
    }

    if (this.activeInsert) {
      if (this.activeInsert.targetStepIndex !== null) {
        this.state.stepIndex = this.activeInsert.targetStepIndex;
      }
      this.activeInsert = null;
      this.skitStage = "none";
      this.lastMode = "default";
      this.saveState();
      this.render();
      return;
    }

    if (this.state.stepIndex > 0) {
      this.rapidNextCount = 0;
      this.consecutiveBacks++;
      const targetIdx = this.state.stepIndex - 1;
      const alreadyEarned = hasAchievement("dunce");

      if (
        this.consecutiveBacks >= 5 &&
        !this.hasTriggeredGangThisVisit &&
        this.canFitDuoSkit()
      ) {
        const triggerChance = alreadyEarned
          ? Math.min(0.9, 0.3 + (this.consecutiveBacks - 5) * 0.15)
          : 1.0;
        if (Math.random() < triggerChance) {
          this.startGangDunceSkit(targetIdx);
          return;
        }
      }

      const peekChance =
        this.consecutiveBacks >= 2
          ? Math.min(0.75, (this.consecutiveBacks - 1) * 0.25)
          : 0;
      const peekGang = Math.random() < peekChance;

      this.activeInsert = this.pickBacktrackSkit(targetIdx, peekGang);
      this.render();
    }
  }

  /**
   * Dismisses the tutorial overlay while preserving progress so it can be resumed.
   *
   * @returns {void}
   */
  private onDismiss(): void {
    this.activeInsert = null;
    this.skitStage = "none";
    this.consecutiveBacks = 0;
    this.state.completed = false;
    this.state.dismissed = true;
    this.saveState();
    this.destroy();
  }

  /**
   * Cleans up global keyboard listeners, removes the overlay DOM, and flushes deferred notifications.
   *
   * @returns {void}
   */
  public destroy(): void {
    this.whatsNewSteps = [];
    this.whatsNewIndex = -1;
    this.simulatedWhatsNewIds = null;
    if (this.boundKeyHandler) {
      window.removeEventListener("keydown", this.boundKeyHandler, true);
      this.boundKeyHandler = null;
    }
    if (this.boundResizeHandler) {
      window.removeEventListener("resize", this.boundResizeHandler);
      this.boundResizeHandler = null;
    }
    if (this.resizeDebounceTimer !== null) {
      window.clearTimeout(this.resizeDebounceTimer);
      this.resizeDebounceTimer = null;
    }
    this.clearNavCooldown();

    const container = document.getElementById("CRABS_Tutorial_Container");
    if (container) container.remove();

    flushDeferredChecklistNotifications();
  }
}
