/**
 * CRABS Tutorial Type Definitions
 *
 * Defines the data structures for tutorial steps and on-screen visual props.
 *
 * @module tutorial/types
 */

/** Represents an image or asset prop displayed during a tutorial step. */
interface TutorialProp {
  assetKey?: string;
  imageSrc?: string;
  top: number;
  left: number;
  maxWidth?: number;
  cssClass?: string;
  highlightGlow?: boolean;
}

/** Represents a single slide in the interactive CRABS tutorial sequence. */
interface TutorialStep {
  id: string;
  poseKey: string;
  i18nKey: string;
  characterPos: { top: number; left: number };
  bubblePos: { top: number; left: number };
  bubbleTail: "tail-bottom" | "tail-top" | "tail-left" | "tail-right";
  bubbleMaxWidth?: number;
  chapterId?: string;
  chapterTitleKey?: string;
  sectionId?: string;
  sectionTitleKey?: string;
  props?: TutorialProp[];
  nextStepOverride?: string;
  onStepEnter?: (tutorial: any) => void;
  onStepExit?: (tutorial: any) => void;
  isTerminal?: boolean;
}
