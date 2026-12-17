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
  kind: "backtrack" | "poke" | "skit" | "sore_resume" | "resume_seq" | "gang_dunce";
  peekGang?: boolean;
  gangPoseKey?: string | null;
  speaker?: "sin" | "gang";
}

interface ResumeSkitBeat {
  poseKey: string | string[];
  bank: keyof typeof SKIT_PHRASE_COUNTS;
}

const SPANK_RESUME_BEATS: ResumeSkitBeat[] = [
  { poseKey: ["char_sore", "char_arms_crossed"], bank: "sore_resume" },
  { poseKey: ["char_cough", "char_determined", "char_hands_on_hips"], bank: "sore_recover" },
];

const NORMAL_RESUME_BEATS: ResumeSkitBeat[] = [
  { poseKey: ["char_very_excited", "char_curtsy", "char_hands_folded"], bank: "resume_welcome" },
  { poseKey: ["char_thinking", "char_thinking2", "char_cough"], bank: "resume_where" },
];

const COMPLETED_RESUME_BEATS: ResumeSkitBeat[] = [
  { poseKey: ["char_very_excited", "char_curtsy"], bank: "completed_resume" },
];

interface GangSkitBeat {
  speaker: "sin" | "gang";
  sinPose: string | string[];
  gangPose: string | null;
  i18nKey?: string;
  bank?: keyof typeof SKIT_PHRASE_COUNTS;
}

const GANG_DUNCE_BEATS: GangSkitBeat[] = [
  { speaker: "gang", sinPose: "char_confused", gangPose: "gang_neutral", i18nKey: "skits.gang_dunce_seq.0" },
  { speaker: "sin", sinPose: ["char_determined", "char_hands_on_hips"], gangPose: "gang_neutral", i18nKey: "skits.gang_dunce_seq.1" },
  { speaker: "gang", sinPose: ["char_determined", "char_hands_on_hips"], gangPose: "gang_neutral", i18nKey: "skits.gang_dunce_seq.2" },
  { speaker: "sin", sinPose: ["char_frustrated", "char_arms_crossed"], gangPose: "gang_neutral", i18nKey: "skits.gang_dunce_seq.3" },
  { speaker: "gang", sinPose: ["char_frustrated", "char_arms_crossed"], gangPose: "gang_smirk", i18nKey: "skits.gang_dunce_seq.4" },
  { speaker: "sin", sinPose: ["char_determined", "char_hands_on_hips"], gangPose: null, i18nKey: "skits.gang_dunce_seq.5" },
  { speaker: "gang", sinPose: ["char_determined", "char_hands_on_hips"], gangPose: "gang_dunce", bank: "gang_dunce_snark" },
  { speaker: "sin", sinPose: ["char_thinking", "char_thinking2"], gangPose: "gang_dunce", bank: "sin_defuse" },
  { speaker: "gang", sinPose: "char_dunce_wyme", gangPose: "gang_smirk", i18nKey: "skits.gang_dunce_seq.8" },
  { speaker: "sin", sinPose: "char_dunce_wyme", gangPose: "gang_laughing", i18nKey: "skits.gang_dunce_seq.9" },
  { speaker: "gang", sinPose: "char_dunce_wyme", gangPose: "gang_laughing", i18nKey: "skits.gang_dunce_seq.10" },
  { speaker: "sin", sinPose: "char_dunce", gangPose: null, bank: "sin_dunce_sad" },
  { speaker: "sin", sinPose: "char_angry", gangPose: null, bank: "sin_dunce_yell" },
  { speaker: "sin", sinPose: ["char_cough", "char_thinking2", "char_thinking"], gangPose: null, bank: "sin_dunce_resume" },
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

const SKIT_PHRASE_COUNTS = {
  poke_body: 5,
  poke_tickle: 5,
  nose_sneeze: 5,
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
} as const;

interface StoredTutorialState {
  stepIndex: number;
  completed: boolean;
  dismissed: boolean;
  forcedQuitBySpank?: boolean;
}

/**
 * Interactive tutorial controller and UI overlay manager.
 *
 * @extends CRABS_Base
 */
export class Tutorial extends CRABS_Base {
  private static activeInstance: Tutorial | null = null;
  private boundKeyHandler: ((e: KeyboardEvent) => void) | null = null;

  private static readonly STORAGE_KEY = "CRABS_TutorialState";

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
  private resumeBeats: ResumeSkitBeat[] = [];
  private resumeBeatIndex: number = 0;
  private resumeReturnStepIndex: number = 0;
  private lastBacktrackIdx: number = -1;
  private lastPhraseByBank: Record<string, number> = {};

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
    localStorage.setItem(Tutorial.STORAGE_KEY, JSON.stringify(this.state));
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
    const wasSpankedOut = Boolean(this.state.forcedQuitBySpank);
    const wasCompleted = Boolean(this.state.completed);
    const isResuming =
      !forceRestart && this.state.dismissed && !wasCompleted;

    this.skitStage = "none";
    this.consecutiveBacks = 0;
    this.gangBeatIndex = 0;

    if (forceRestart) {
      this.state.stepIndex = 0;
      this.state.completed = false;
      this.state.dismissed = false;
      this.lastMode = "default";
    } else if (wasCompleted && !wasSpankedOut) {
      const postIntroIdx = Math.max(
        0,
        TUTORIAL_STEPS.findIndex((s) => s.id === "tutorial_guide_close"),
      );
      this.state.stepIndex = postIntroIdx;
      this.state.completed = false;
      this.state.dismissed = false;
      this.lastMode = "default";
      this.saveState();
      this.startResumeSequence(COMPLETED_RESUME_BEATS, postIntroIdx);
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
      this.startResumeSequence(NORMAL_RESUME_BEATS, this.state.stepIndex);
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
   * Renders a single beat of the active resume transition sequence.
   *
   * @param {number} beatIdx - Zero-based index into `resumeBeats`.
   * @returns {void}
   */
  private renderResumeBeat(beatIdx: number): void {
    const beat = this.resumeBeats[beatIdx];
    if (!beat) return;

    this.activeInsert = {
      text: this.pickSkitPhrase(beat.bank),
      poseKey: this.pickRandomPose(beat.poseKey),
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
    const beat = GANG_DUNCE_BEATS[beatIdx];
    if (!beat) return;

    if (beatIdx === 8) {
      // type sin.1337 in the secret checklist page to earn a special unique achievement!
      addAchievement("dunce", { defer: true });
    }

    const text = beat.bank
      ? this.pickSkitPhrase(beat.bank)
      : this.t(beat.i18nKey || "");

    this.activeInsert = {
      text,
      poseKey: this.pickRandomPose(beat.sinPose),
      gangPoseKey: beat.gangPose,
      speaker: beat.speaker,
      targetStepIndex: this.gangReturnStepIndex,
      kind: "gang_dunce",
    };
    this.render();
  }

  /**
   * Starts the Gang dunce-cap skit and stores the step index to return to afterward.
   *
   * @param {number} targetStepIndex - Step index to resume once the skit finishes.
   * @returns {void}
   */
  private startGangDunceSkit(targetStepIndex: number): void {
    this.gangBeatIndex = 0;
    this.gangReturnStepIndex = targetStepIndex;
    this.renderGangDunceBeat(0);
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
    return TUTORIAL_STEPS[this.state.stepIndex]?.poseKey || "char_pointing_right";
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

    if (this.inRect(relX, relY, zones.nose)) return "nose";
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
          poseKey: this.pickRandomPose(["char_indignant", "char_arms_crossed"]),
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
    return text
      .replace(/\{\{drawerBind\}\}/g, drawerBind)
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
  }

  /**
   * Resolves the appropriate dialogue variant (default, back, or resume) for a step.
   *
   * @param {TutorialStep} step - The tutorial step being rendered.
   * @returns {string} Formatted dialogue HTML for the step.
   */
  private getStepDialogue(step: TutorialStep): string {
    const base = step.i18nKey;
    let text = "";
    if (this.lastMode === "back") {
      const backLine = this.t(`${base}.back`);
      if (backLine && backLine !== `${base}.back`) text = backLine;
    }
    if (!text && this.lastMode === "resume") {
      const resumeLine = this.t(`${base}.resume`);
      if (resumeLine && resumeLine !== `${base}.resume`) text = resumeLine;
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
    let step = TUTORIAL_STEPS[this.state.stepIndex];

    // Failsafe: If cache points to a step that no longer exists, reset it
    if (!step) {
      console.warn(
        `[CRABS Tutorial] Step ${this.state.stepIndex} not found. Resetting state.`,
      );
      this.resetState();
      step = TUTORIAL_STEPS[this.state.stepIndex];
      if (!step) return; // Abort completely if TUTORIAL_STEPS is empty
    }

    const isInsert = this.activeInsert !== null;
    const isGangDunce = this.activeInsert?.kind === "gang_dunce";
    const isCenteredInsert =
      this.activeInsert?.kind === "backtrack" ||
      this.activeInsert?.kind === "sore_resume" ||
      this.activeInsert?.kind === "resume_seq";
    const isPeekGang = Boolean(this.activeInsert?.peekGang);
    const hasGangOnStage =
      isGangDunce && Boolean(this.activeInsert?.gangPoseKey);
    const gangSpeaking = isGangDunce && this.activeInsert?.speaker === "gang";
    const isAngryExit = this.skitStage === "angry_exit";
    const isFirst = !isInsert && this.state.stepIndex === 0;
    const isLast =
      isAngryExit ||
      (!isInsert && this.state.stepIndex === TUTORIAL_STEPS.length - 1);
    const maxW =
      isCenteredInsert || isGangDunce
        ? "380px"
        : step.bubbleMaxWidth
          ? `${step.bubbleMaxWidth}px`
          : "360px";

    const char1Left = isGangDunce
      ? hasGangOnStage
        ? 36
        : 50
      : isCenteredInsert
        ? 50
        : step.characterPos.left;
    const char1Top =
      isGangDunce || isCenteredInsert ? 62 : step.characterPos.top;
    const bubble1Left = isGangDunce
      ? hasGangOnStage
        ? 36
        : 50
      : isCenteredInsert
        ? 50
        : step.bubblePos.left;
    const bubble1Top =
      isGangDunce || isCenteredInsert ? 26 : step.bubblePos.top;

    const formattedText = isInsert
      ? this.formatDialogue(this.activeInsert!.text)
      : this.getStepDialogue(step);

    const char2Visible = isPeekGang || hasGangOnStage;
    const char2Pose = isPeekGang
      ? "gang_around_corner"
      : this.activeInsert?.gangPoseKey || "gang_neutral";

    const templateVars: Record<string, string> = {
      sidebarTitle: this.t("headers.chapters"),
      chapterItems: this.buildChapterSidebar(step),
      dialogueText: gangSpeaking ? "" : formattedText,
      bubbleDisplay: gangSpeaking ? "none" : "block",
      stepCounter: isInsert
        ? `-- / ${TUTORIAL_STEPS.length}`
        : `${this.state.stepIndex + 1} / ${TUTORIAL_STEPS.length}`,
      prevLabel: this.t("controls.prev"),
      nextLabel: isLast ? this.t("controls.finish") : this.t("controls.next"),
      closeTooltip: this.t("controls.close"),
      closeIcon: Assets.printimage({
        key: "close",
        css_class_override: "CRABS_icon",
      }),
      characterImage: Assets.printimage({
        key: (isInsert ? this.activeInsert!.poseKey : step.poseKey) as any,
      }),
      charExtraClass:
        isInsert &&
        (this.activeInsert!.poseKey === "char_dunce" ||
          this.activeInsert!.poseKey === "char_dunce_wyme")
          ? "CRABS_tut_character_dunce"
          : "",
      charTop: `${char1Top}`,
      charLeft: `${char1Left}`,
      bubbleTop: `${bubble1Top}`,
      bubbleLeft: `${bubble1Left}`,
      bubbleTailClass:
        isCenteredInsert || isGangDunce ? "tail-bottom" : step.bubbleTail,
      bubbleMaxWidth: maxW,
      char2Display: char2Visible ? "block" : "none",
      char2ExtraClass: isPeekGang ? "CRABS_tut_character_peek" : "",
      char2Top: `${isPeekGang ? 56 : 62}`,
      char2Left: `${isPeekGang ? 95 : 64}`,
      character2Image: char2Visible
        ? Assets.printimage({ key: char2Pose as any })
        : "",
      bubble2Display: gangSpeaking ? "block" : "none",
      bubble2Top: "26",
      bubble2Left: "64",
      bubble2TailClass: "tail-bottom",
      bubble2MaxWidth: "380px",
      dialogue2Text: gangSpeaking ? formattedText : "",
      propsContainer:
        isCenteredInsert || isGangDunce ? "" : this.buildPropsHtml(step),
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
    });

    this.buildui(undefined, undefined, container);

    const charEl = container.querySelector(
      "#CRABS_tut_character",
    ) as HTMLElement | null;
    if (charEl) {
      charEl.addEventListener("click", (e) => this.onCharacterClick(e));
    }

    const prevBtn = container.querySelector(
      "#CRABS_tut_btn_prev",
    ) as HTMLButtonElement;
    if (prevBtn) prevBtn.disabled = isFirst;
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
      "CRABS_tut_chapter_item",
      (jumpIndex: string) => {
        const idx = parseInt(jumpIndex, 10);
        if (!isNaN(idx) && idx >= 0 && idx < TUTORIAL_STEPS.length) {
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
  }

  /**
   * Advances the Gang dunce-cap skit to the next beat or resumes the tutorial.
   *
   * @returns {void}
   */
  private advanceGangDunceSkit(): void {
    this.gangBeatIndex++;
    if (this.gangBeatIndex < GANG_DUNCE_BEATS.length) {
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
   * Advances to the next tutorial step, insert target, or exits on completion.
   *
   * @returns {void}
   */
  private onNext(): void {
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

    if (this.activeInsert?.kind === "resume_seq") {
      this.advanceResumeSequence();
      return;
    }

    if (this.activeInsert) {
      const wasBacktrack = this.activeInsert.kind === "backtrack";
      if (this.activeInsert.targetStepIndex !== null) {
        this.state.stepIndex = this.activeInsert.targetStepIndex;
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
      this.state.stepIndex++;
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
      this.consecutiveBacks++;
      const targetIdx = this.state.stepIndex - 1;
      const alreadyEarned = hasAchievement("dunce");

      if (this.consecutiveBacks >= 5) {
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
    if (this.boundKeyHandler) {
      window.removeEventListener("keydown", this.boundKeyHandler, true);
      this.boundKeyHandler = null;
    }

    const container = document.getElementById("CRABS_Tutorial_Container");
    if (container) container.remove();

    flushDeferredChecklistNotifications();
  }
}
