import { describe, it, expect, beforeEach } from "vitest";
import { Tutorial } from "../tutorial";
import { TUTORIAL_STEPS } from "../steps";
import { createMockModSDK } from "mockups/mod-sdk";

describe("Tutorial What's New Tracking", () => {
  let tutorial: Tutorial;

  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = "";
    const mockSdk = createMockModSDK();
    tutorial = new Tutorial(mockSdk as any);
  });

  it("does not trigger What's New for a brand-new user and records knownStepIds", () => {
    tutorial.startTutorial();

    const whatsNewBtn = document.getElementById("CRABS_tut_btn_whatsnew");
    expect(whatsNewBtn?.parentElement?.style.display).toBe("none");

    const saved = JSON.parse(
      localStorage.getItem("CRABS_TutorialState") || "{}",
    );
    expect(Array.isArray(saved.knownStepIds)).toBe(true);
    expect(saved.knownStepIds.length).toBeGreaterThan(0);
    expect(saved.pendingWhatsNewIds).toEqual([]);
  });

  it("migrates legacy completed users cleanly without a false What's New prompt", () => {
    localStorage.setItem(
      "CRABS_TutorialState",
      JSON.stringify({
        stepIndex: 0,
        completed: true,
        dismissed: false,
      }),
    );

    tutorial.startTutorial();

    const whatsNewBtn = document.getElementById("CRABS_tut_btn_whatsnew");
    expect(whatsNewBtn?.parentElement?.style.display).toBe("none");

    const saved = JSON.parse(
      localStorage.getItem("CRABS_TutorialState") || "{}",
    );
    expect(Array.isArray(saved.knownStepIds)).toBe(true);
    expect(saved.pendingWhatsNewIds).toEqual([]);
  });

  it("detects newly added slides automatically, plays the separate What's New tour, and clears pending IDs", () => {
    const allNonTerminalIds = TUTORIAL_STEPS.filter((s) => !s.isTerminal).map(
      (s) => s.id,
    );
    const simulatedNewId = "music_player";
    const priorIds = allNonTerminalIds.filter((id) => id !== simulatedNewId);

    localStorage.setItem(
      "CRABS_TutorialState",
      JSON.stringify({
        stepIndex: 0,
        completed: true,
        dismissed: false,
        knownStepIds: priorIds,
      }),
    );

    tutorial.startTutorial();

    const whatsNewBtn = document.getElementById(
      "CRABS_tut_btn_whatsnew",
    ) as HTMLButtonElement | null;
    expect(whatsNewBtn).not.toBeNull();
    expect(whatsNewBtn?.parentElement?.style.display).toBe("flex");
    expect(whatsNewBtn?.textContent).toContain("(1)");

    // Click "See What's New" -> natural intro beat
    whatsNewBtn?.click();
    expect(document.querySelector(".CRABS_tut_counter")?.textContent).toBe(
      "What's New",
    );

    // Click Next -> renders the unseen new slide and marks it seen
    (
      document.getElementById("CRABS_tut_btn_next") as HTMLButtonElement
    )?.click();
    expect(document.querySelector(".CRABS_tut_counter")?.textContent).toBe(
      "1 / 1",
    );

    const afterView = JSON.parse(
      localStorage.getItem("CRABS_TutorialState") || "{}",
    );
    expect(afterView.pendingWhatsNewIds).toEqual([]);

    // Click Next -> changelog link beat
    const nextBtn = document.getElementById(
      "CRABS_tut_btn_next",
    ) as HTMLButtonElement;
    nextBtn.click();
    const changelogLink = document.querySelector(
      ".CRABS_tut_changelog_link",
    ) as HTMLAnchorElement | null;
    expect(changelogLink).not.toBeNull();
    expect(changelogLink?.getAttribute("href")).toContain("/changelog.md");

    // Click Next -> natural outro beat with Finish button
    (
      document.getElementById("CRABS_tut_btn_next") as HTMLButtonElement
    )?.click();
    expect(
      document.getElementById("CRABS_tut_btn_next")?.textContent,
    ).toBe("Finish");

    // Click Finish -> closes overlay
    (
      document.getElementById("CRABS_tut_btn_next") as HTMLButtonElement
    )?.click();
    expect(document.getElementById("CRABS_Tutorial_Container")).toBeNull();
  });

  it("triggers What's New once for any user who has ever viewed the tutorial, even if not completed/dismissed", () => {
    const allNonTerminalIds = TUTORIAL_STEPS.filter((s) => !s.isTerminal).map(
      (s) => s.id,
    );
    const priorIds = allNonTerminalIds.filter((id) => id !== "alt_tracker");

    localStorage.setItem(
      "CRABS_TutorialState",
      JSON.stringify({
        stepIndex: 2,
        completed: false,
        dismissed: false,
        knownStepIds: priorIds,
      }),
    );

    tutorial.startTutorial();
    const whatsNewBtn = document.getElementById(
      "CRABS_tut_btn_whatsnew",
    ) as HTMLButtonElement | null;
    expect(whatsNewBtn?.parentElement?.style.display).toBe("flex");

    // Skipping the prompt via Next marks those pending slides as acknowledged
    (
      document.getElementById("CRABS_tut_btn_next") as HTMLButtonElement
    )?.click();
    tutorial.destroy();

    // Re-opening without new changes does not trigger What's New again
    tutorial.startTutorial();
    expect(
      document.getElementById("CRABS_tut_btn_whatsnew")?.parentElement?.style
        .display,
    ).toBe("none");
  });

  it("runs whatsnew-simulation without mutating saved tutorial state", () => {
    const originalState = {
      stepIndex: 4,
      completed: false,
      dismissed: true,
      knownStepIds: TUTORIAL_STEPS.filter((s) => !s.isTerminal).map((s) => s.id),
      pendingWhatsNewIds: [],
    };
    localStorage.setItem("CRABS_TutorialState", JSON.stringify(originalState));

    tutorial.startWhatsNewSimulation();

    const whatsNewBtn = document.getElementById(
      "CRABS_tut_btn_whatsnew",
    ) as HTMLButtonElement | null;
    expect(whatsNewBtn?.parentElement?.style.display).toBe("flex");

    whatsNewBtn?.click();
    (
      document.getElementById("CRABS_tut_btn_next") as HTMLButtonElement
    )?.click();
    expect(document.querySelector(".CRABS_tut_counter")?.textContent).toMatch(
      /^1 \/ \d+$/,
    );

    const persisted = JSON.parse(
      localStorage.getItem("CRABS_TutorialState") || "{}",
    );
    expect(persisted).toEqual(originalState);
  });
});
