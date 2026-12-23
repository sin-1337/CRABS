import { describe, it, expect, beforeEach } from "vitest";
import { AltTracker } from "../alts";

describe("AltTracker Store", () => {
  beforeEach(() => {
    localStorage.clear();
    AltTracker.resetForTesting();
  });

  it("links accounts transitively and merges separate groups", () => {
    AltTracker.linkMembers({ number: 1001, name: "Alice" }, { number: 1002, name: "Alicia" });
    AltTracker.linkMembers({ number: 2001, name: "Bob" }, { number: 2002, name: "Bobby" });

    // Merging two existing groups by linking one member from each
    AltTracker.linkMembers({ number: 1002 }, { number: 2001 });

    const alts = AltTracker.getAlts(1001);
    expect(alts.map((a) => a.number).sort()).toEqual([1002, 2001, 2002]);
  });

  it("unlinks members and dissolves groups with fewer than 2 remaining", () => {
    AltTracker.linkMembers({ number: 101, name: "Main" }, { number: 102, name: "Alt" });
    expect(AltTracker.getAlts(101)).toHaveLength(1);

    AltTracker.unlinkMember(102);
    expect(AltTracker.getAlts(101)).toEqual([]);
    expect(AltTracker.getGroup(101)).toBeNull();
  });

  it("detects when linked alts are present in the same room", () => {
    AltTracker.linkMembers({ number: 111, name: "Sin" }, { number: 222, name: "SinAlt" });
    AltTracker.linkMembers({ number: 111 }, { number: 333, name: "SinAlt2" });

    const roomSet = new Set<number>([111, 222, 999]);
    const inRoom = AltTracker.getInRoomAlts(111, roomSet);
    expect(inRoom.map((m) => m.number)).toEqual([222]);
  });

  it("exports and merges imported JSON backups cleanly", () => {
    AltTracker.linkMembers({ number: 500, name: "One" }, { number: 501, name: "Two" });
    AltTracker.setGroupLabel(500, "Test Group");
    const exported = AltTracker.exportJson();

    localStorage.clear();
    AltTracker.resetForTesting();
    AltTracker.linkMembers({ number: 501, name: "Two" }, { number: 502, name: "Three" });

    const summary = AltTracker.importJson(exported, "merge");
    expect(summary.groups).toBe(1);
    expect(summary.members).toBe(3);
    expect(AltTracker.getGroup(500)?.label).toBe("Test Group");
    expect(AltTracker.getAlts(500).map((m) => m.number).sort()).toEqual([501, 502]);
  });
});
