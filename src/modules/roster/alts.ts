/**
 * CRABS Alt Tracker Store
 *
 * Manages browser-local identity clusters ("alt groups") linking multiple
 * Bondage Club member numbers suspected to belong to the same player.
 * Persists to `localStorage` so data is shared across all of the user's
 * own accounts on the same browser and never impacts server ExtensionSettings.
 *
 * @module roster/alts
 */

export interface AltMember {
  number: number;
  name: string;
  updatedAt: number;
}

export interface AltGroup {
  id: string;
  label?: string;
  members: Record<number, AltMember>;
}

interface PersistedAltStore {
  version: 1;
  groups: Record<string, AltGroup>;
}

const ALT_STORAGE_KEY = "CRABS_AltGroups";

export class AltTracker {
  private static groups: Record<string, AltGroup> = {};
  private static memberToGroup: Map<number, string> = new Map();
  private static loaded = false;

  /** Ensures the store is hydrated from localStorage before reads/writes. */
  private static ensureLoaded(): void {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const raw = localStorage.getItem(ALT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedAltStore>;
      if (parsed && typeof parsed.groups === "object" && parsed.groups) {
        this.groups = this.sanitizeGroups(parsed.groups);
        this.rebuildIndex();
      }
    } catch {
      this.groups = {};
      this.memberToGroup.clear();
    }
  }

  /** Resets in-memory cache (primarily for unit tests). */
  public static resetForTesting(): void {
    this.groups = {};
    this.memberToGroup.clear();
    this.loaded = false;
  }

  private static sanitizeGroups(
    rawGroups: Record<string, unknown>,
  ): Record<string, AltGroup> {
    const clean: Record<string, AltGroup> = {};
    for (const [gid, rawGroup] of Object.entries(rawGroups)) {
      if (!rawGroup || typeof rawGroup !== "object") continue;
      const g = rawGroup as Partial<AltGroup>;
      if (!g.members || typeof g.members !== "object") continue;

      const members: Record<number, AltMember> = {};
      for (const [k, rawMember] of Object.entries(g.members)) {
        const num = Number(k);
        if (!Number.isInteger(num) || num <= 0) continue;
        const m = rawMember as Partial<AltMember>;
        members[num] = {
          number: num,
          name: typeof m?.name === "string" ? m.name.slice(0, 64) : "",
          updatedAt:
            typeof m?.updatedAt === "number" && Number.isFinite(m.updatedAt)
              ? m.updatedAt
              : Date.now(),
        };
      }

      if (Object.keys(members).length >= 2) {
        clean[gid] = {
          id: gid,
          label:
            typeof g.label === "string" && g.label.trim()
              ? g.label.trim().slice(0, 64)
              : undefined,
          members,
        };
      }
    }
    return clean;
  }

  private static rebuildIndex(): void {
    this.memberToGroup.clear();
    for (const [gid, group] of Object.entries(this.groups)) {
      for (const key of Object.keys(group.members)) {
        const num = Number(key);
        if (Number.isInteger(num) && num > 0) {
          this.memberToGroup.set(num, gid);
        }
      }
    }
  }

  private static save(): void {
    try {
      const payload: PersistedAltStore = {
        version: 1,
        groups: this.groups,
      };
      localStorage.setItem(ALT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }

  /** Returns the alt group containing `memberNumber`, or null if unlinked. */
  public static getGroup(memberNumber: number): AltGroup | null {
    this.ensureLoaded();
    const gid = this.memberToGroup.get(memberNumber);
    return gid ? this.groups[gid] || null : null;
  }

  /** Returns all other linked alts for `memberNumber`, sorted by name then number. */
  public static getAlts(memberNumber: number): AltMember[] {
    const group = this.getGroup(memberNumber);
    if (!group) return [];
    return Object.values(group.members)
      .filter((m) => m.number !== memberNumber)
      .sort((a, b) => {
        const nameCmp = (a.name || "").localeCompare(b.name || "");
        return nameCmp !== 0 ? nameCmp : a.number - b.number;
      });
  }

  /** Returns any linked alts of `memberNumber` that are also present in `roomNumbers`. */
  public static getInRoomAlts(
    memberNumber: number,
    roomNumbers: Set<number>,
  ): AltMember[] {
    return this.getAlts(memberNumber).filter((alt) =>
      roomNumbers.has(alt.number),
    );
  }

  /**
   * Links two member numbers into the same alt group, merging existing groups
   * transitively when needed.
   */
  public static linkMembers(
    a: { number: number; name?: string },
    b: { number: number; name?: string },
  ): AltGroup | null {
    this.ensureLoaded();
    if (
      !Number.isInteger(a.number) ||
      !Number.isInteger(b.number) ||
      a.number <= 0 ||
      b.number <= 0 ||
      a.number === b.number
    ) {
      return null;
    }

    const now = Date.now();
    const gidA = this.memberToGroup.get(a.number);
    const gidB = this.memberToGroup.get(b.number);

    let targetGroup: AltGroup;

    if (gidA && gidB && gidA === gidB) {
      targetGroup = this.groups[gidA];
    } else if (gidA && gidB) {
      // Merge group B into group A
      const groupA = this.groups[gidA];
      const groupB = this.groups[gidB];
      for (const [numKey, member] of Object.entries(groupB.members)) {
        const num = Number(numKey);
        if (!groupA.members[num] || member.updatedAt > groupA.members[num].updatedAt) {
          groupA.members[num] = member;
        }
      }
      if (!groupA.label && groupB.label) {
        groupA.label = groupB.label;
      }
      delete this.groups[gidB];
      targetGroup = groupA;
    } else if (gidA) {
      targetGroup = this.groups[gidA];
    } else if (gidB) {
      targetGroup = this.groups[gidB];
    } else {
      const id = `alt_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      targetGroup = { id, members: {} };
      this.groups[id] = targetGroup;
    }

    const upsert = (entry: { number: number; name?: string }) => {
      const existing = targetGroup.members[entry.number];
      const cleanName = (entry.name || "").trim().slice(0, 64);
      targetGroup.members[entry.number] = {
        number: entry.number,
        name: cleanName || existing?.name || "",
        updatedAt: now,
      };
    };

    upsert(a);
    upsert(b);

    this.rebuildIndex();
    this.save();
    return targetGroup;
  }

  /** Removes `memberNumber` from its alt group, dissolving the group if < 2 remain. */
  public static unlinkMember(memberNumber: number): void {
    this.ensureLoaded();
    const gid = this.memberToGroup.get(memberNumber);
    if (!gid) return;
    const group = this.groups[gid];
    if (!group) {
      this.rebuildIndex();
      return;
    }

    delete group.members[memberNumber];
    if (Object.keys(group.members).length < 2) {
      delete this.groups[gid];
    }

    this.rebuildIndex();
    this.save();
  }

  /** Updates the optional label/note for `memberNumber`'s alt group. */
  public static setGroupLabel(memberNumber: number, label: string): void {
    this.ensureLoaded();
    const group = this.getGroup(memberNumber);
    if (!group) return;
    const trimmed = label.trim().slice(0, 64);
    group.label = trimmed || undefined;
    this.save();
  }

  /** Refreshes cached display names for any already-tracked members seen in the room. */
  public static refreshRoomNames(
    occupants: Array<{ MemberNumber?: number; Name?: string; Nickname?: string }>,
  ): void {
    this.ensureLoaded();
    let changed = false;
    const now = Date.now();
    for (const char of occupants) {
      const num = Number(char.MemberNumber);
      if (!Number.isInteger(num) || num <= 0) continue;
      const gid = this.memberToGroup.get(num);
      if (!gid) continue;
      const member = this.groups[gid]?.members[num];
      const displayName = (char.Nickname || char.Name || "").trim().slice(0, 64);
      if (member && displayName && member.name !== displayName) {
        member.name = displayName;
        member.updatedAt = now;
        changed = true;
      }
    }
    if (changed) {
      this.save();
    }
  }

  /** Serializes all alt groups as formatted JSON for permanent backup/export. */
  public static exportJson(): string {
    this.ensureLoaded();
    const payload: PersistedAltStore = {
      version: 1,
      groups: this.groups,
    };
    return JSON.stringify(payload, null, 2);
  }

  /**
   * Imports alt groups from a JSON string, either merging transitively into
   * existing groups or replacing the local store.
   */
  public static importJson(
    raw: string,
    mode: "merge" | "replace" = "merge",
  ): { groups: number; members: number } {
    this.ensureLoaded();
    const parsed = JSON.parse(raw) as Partial<PersistedAltStore>;
    if (!parsed || typeof parsed.groups !== "object" || !parsed.groups) {
      throw new Error("Invalid CRABS alt backup format.");
    }

    const incoming = this.sanitizeGroups(parsed.groups);
    if (mode === "replace") {
      this.groups = incoming;
      this.rebuildIndex();
      this.save();
    } else {
      for (const group of Object.values(incoming)) {
        const list = Object.values(group.members);
        if (list.length < 2) continue;
        const anchor = list[0];
        for (let i = 1; i < list.length; i++) {
          this.linkMembers(anchor, list[i]);
        }
        if (group.label) {
          const merged = this.getGroup(anchor.number);
          if (merged && !merged.label) {
            merged.label = group.label;
          }
        }
      }
      this.save();
    }

    return {
      groups: Object.keys(this.groups).length,
      members: this.memberToGroup.size,
    };
  }
}
