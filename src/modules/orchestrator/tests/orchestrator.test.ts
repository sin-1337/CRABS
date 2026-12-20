import { describe, it, expect, beforeEach, vi } from "vitest";
import { Orchestrator } from "../orchestrator";
import { Drawer } from "@/modules/base";
import { Settings } from "@/modules/settings";
import { Notification } from "@/modules/notifications";
import { createMockModSDK } from "mockups/mod-sdk";
import { createMockCharacter } from "mockups/character";

describe("Orchestrator Module", () => {
  let mockSdk: ReturnType<typeof createMockModSDK>;
  let mockRoster: any;
  let mockBanner: any;
  let orchestrator: Orchestrator;

  beforeEach(() => {
    const win = window as any;

    win.CurrentScreen = "ChatRoom";
    win.CurrentCharacter = null;
    win.ChatRoomCharacter = [];
    win.ChatRoomData = {
      Name: "Dungeon_Cell",
      ID: "10101",
      Custom: { SizeMode: 0 },
    };
    win.Player = createMockCharacter({
      MemberNumber: 10001,
      Name: "Tester",
      LastChatRoom: { Name: "Dungeon_Cell" },
    });

    win.ChatRoomExit = vi.fn();
    win.MouseIn = vi.fn(() => false);
    win.InformationSheetSelection = null;

    mockSdk = createMockModSDK();
    mockRoster = {
      buildroster: vi.fn(() => "mock-roster-counts"),
    };
    mockBanner = {
      drawBanner: vi.fn(),
    };

    // Ensure Settings singleton data exists
    if (!Settings.instance) {
      (Settings as any).instance = {
        data: {
          showBanner: true,
          closeDrawerOnChat: true,
          respawnBannerOnMapView: true,
        },
        syncGameState: vi.fn(),
      };
    }

    orchestrator = new Orchestrator(mockSdk, mockRoster, mockBanner);
  });

  it("registers essential engine hooks on initialization", () => {
    const registeredHooks = [
      "ChatRoomExit",
      "ChatRoomRun",
      "ChatRoomSendChat",
      "ChatRoomUpdateDisplay",
      "ChatRoomSync",
      "CommonSetScreen",
      "ChatRoomFocusCharacter",
      "DialogLeave",
      "OnlineProfileLoad",
      "OnlineProfileRun",
      "OnlineProfileUnload",
    ];

    for (const hookName of registeredHooks) {
      expect(mockSdk.hookFunction).toHaveBeenCalledWith(
        hookName,
        expect.any(Number),
        expect.any(Function),
      );
    }
  });

  it("resets room tracking and updates Drawer visibility on ChatRoomExit", () => {
    const updateVisibilitySpy = vi.spyOn(Drawer, "updateVisibility");

    mockSdk.triggerHook("ChatRoomExit");

    expect(updateVisibilitySpy).toHaveBeenCalled();
  });

  it("stows Drawer when submitting regular chat if closeDrawerOnChat is enabled", () => {
    const closeSpy = vi.spyOn(Drawer, "close");
    document.body.innerHTML = `<textarea id="InputChat">hello dungeon</textarea>`;

    mockSdk.triggerHook("ChatRoomSendChat");

    expect(closeSpy).toHaveBeenCalled();
  });

  it("does NOT stow Drawer when submitting CRABS slash commands", () => {
    const closeSpy = vi.spyOn(Drawer, "close");
    document.body.innerHTML = `<textarea id="InputChat">/crabs roster</textarea>`;

    mockSdk.triggerHook("ChatRoomSendChat");

    expect(closeSpy).not.toHaveBeenCalled();
  });

  it("triggers initial room join routine and dispatches Banner", () => {
    const drawBannerSpy = vi.spyOn(orchestrator, "drawbanner");

    mockSdk.triggerHook("ChatRoomUpdateDisplay");

    expect(drawBannerSpy).toHaveBeenCalled();
    expect(mockBanner.drawBanner).toHaveBeenCalledWith();
  });

  it("normalizes math alphanumerics and zalgo in profile text on DOM button click", () => {
    const win = window as any;
    win.OnlineProfile = { mode: "description" };

    const target = createMockCharacter({
      MemberNumber: 77777,
      Description: "𝐇𝐞𝐥𝐥𝐨 T̷e̵s̶t̸",
    });
    win.InformationSheetSelection = target;

    document.body.innerHTML = `
      <div id="online-profile-screen">
        <div id="online-profile-screen-menu" role="menubar"></div>
        <textarea id="online-profile-description-input">${target.Description}</textarea>
      </div>
    `;

    mockSdk.triggerHook("OnlineProfileLoad");

    const btn = document.getElementById(
      "CRABS_ProfileNormalizeBtn",
    ) as HTMLButtonElement | null;
    expect(btn).not.toBeNull();
    expect(btn?.getAttribute("aria-checked")).toBe("false");

    // Click to toggle normalization
    btn?.click();

    const input = document.getElementById(
      "online-profile-description-input",
    ) as HTMLTextAreaElement;
    expect(input.value).toBe("Hello Test");
    expect(target.Description).toBe("Hello Test");
    expect(btn?.getAttribute("aria-checked")).toBe("true");

    // Click again to toggle back to raw original
    btn?.click();
    expect(input.value).toBe("𝐇𝐞𝐥𝐥𝐨 T̷e̵s̶t̸");
    expect(target.Description).toBe("𝐇𝐞𝐥𝐥𝐨 T̷e̵s̶t̸");
    expect(btn?.getAttribute("aria-checked")).toBe("false");

    // Unload cleans up the button
    mockSdk.triggerHook("OnlineProfileUnload");
    expect(document.getElementById("CRABS_ProfileNormalizeBtn")).toBeNull();
  });

  describe("Map Location Share Admin Block Notifications", () => {
    it("notifies when entering map view while location sharing is blocked", () => {
      const win = window as any;
      win.ChatRoomData = {
        ID: 123,
        BlockCategory: ["Location"],
      };
      win.ChatRoomMapViewIsActive = vi.fn(() => true);
      win.ChatRoomIsViewActive = vi.fn((view) => view === "Map");

      const notifySpy = vi
        .spyOn(Notification, "send")
        .mockImplementation(() => {});

      mockSdk.triggerHook("ChatRoomUpdateDisplay");

      expect(notifySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Compass Disabled",
          message: "Location share blocked by admin, compass disabled",
        }),
      );
    });

    it("notifies mid-session when admin sync adds Location block while on map", () => {
      const win = window as any;
      win.ChatRoomData = { ID: 123, BlockCategory: [] };
      win.ChatRoomMapViewIsActive = vi.fn(() => true);
      win.ChatRoomIsViewActive = vi.fn((view) => view === "Map");

      const notifySpy = vi
        .spyOn(Notification, "send")
        .mockImplementation(() => {});

      // Initial state: not blocked
      mockSdk.triggerHook("ChatRoomUpdateDisplay");
      expect(notifySpy).not.toHaveBeenCalled();

      // Admin updates room mid-session
      win.ChatRoomData.BlockCategory = ["Location"];
      mockSdk.triggerHook("ChatRoomSync");

      expect(notifySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Compass Disabled",
          message: "Location share blocked by admin, compass disabled",
        }),
      );
    });
  });

  describe("Non-Friend & Mod Beep Filter", () => {
    it("allows all beeps through when filterNonFriendBeeps is disabled", () => {
      const win = window as any;
      win.Player.FriendList = [20002];
      Settings.instance.data.filterNonFriendBeeps = false;
      const downstream = vi.fn();
      mockSdk.hookFunction("ServerAccountBeep", 0, (args, next) => {
        downstream(args[0]);
        return next(args);
      });

      mockSdk.triggerHook("ServerAccountBeep", [
        {
          MemberNumber: -1,
          MemberName: "The Void",
          BeepType: "WCE",
          Message: "void beep",
        },
      ]);

      expect(downstream).toHaveBeenCalledTimes(1);
    });

    it("blocks WCE void, non-friend, and mod-typed beeps when enabled", () => {
      const win = window as any;
      win.Player.FriendList = [20002];
      Settings.instance.data.filterNonFriendBeeps = true;
      const downstream = vi.fn();
      mockSdk.hookFunction("ServerAccountBeep", 0, (args, next) => {
        downstream(args[0]);
        return next(args);
      });

      // Void / negative ID beep
      mockSdk.triggerHook("ServerAccountBeep", [
        {
          MemberNumber: -1,
          MemberName: "The Void",
          BeepType: "",
          Message: "hello from void",
        },
      ]);
      // Non-friend beep
      mockSdk.triggerHook("ServerAccountBeep", [
        {
          MemberNumber: 99999,
          MemberName: "Stranger",
          BeepType: "",
          Message: "hi",
        },
      ]);
      // Mod-typed beep from a friend
      mockSdk.triggerHook("ServerAccountBeep", [
        {
          MemberNumber: 20002,
          MemberName: "Friend",
          BeepType: "BCX",
          Message: "mod payload",
        },
      ]);

      expect(downstream).not.toHaveBeenCalled();
    });

    it("allows genuine friend and leash beeps when enabled", () => {
      const win = window as any;
      win.Player.FriendList = [20002];
      Settings.instance.data.filterNonFriendBeeps = true;
      const downstream = vi.fn();
      mockSdk.hookFunction("ServerAccountBeep", 0, (args, next) => {
        downstream(args[0]);
        return next(args);
      });

      mockSdk.triggerHook("ServerAccountBeep", [
        {
          MemberNumber: 20002,
          MemberName: "Friend",
          BeepType: "",
          Message: "hey!",
        },
      ]);
      mockSdk.triggerHook("ServerAccountBeep", [
        {
          MemberNumber: 20002,
          MemberName: "Friend",
          BeepType: "Leash",
          Message: "",
        },
      ]);

      expect(downstream).toHaveBeenCalledTimes(2);
    });

    it("blocks WCE SDK.callOriginal ServerAccountBeep notifications via ServerShowBeep and prunes log", async () => {
      const win = window as any;
      win.Player.FriendList = [20002];
      win.FriendListBeepLog = [
        { MemberNumber: 20002, MemberName: "Friend" },
        { MemberNumber: 10001, MemberName: "WCE" },
      ];
      Settings.instance.data.filterNonFriendBeeps = true;
      const downstreamShow = vi.fn();
      mockSdk.hookFunction("ServerShowBeep", 0, (args, next) => {
        downstreamShow(args);
        return next(args);
      });

      // WCE fbcBeepNotify passes Player.MemberNumber (10001) directly to ServerShowBeep
      mockSdk.triggerHook("ServerShowBeep", [
        "WCE has received significant updates",
        10000,
        {
          memberNumber: 10001,
          memberName: "WCE",
          chatRoomName: "WCE Changelog",
        },
      ]);

      expect(downstreamShow).not.toHaveBeenCalled();

      await Promise.resolve();
      expect(win.FriendListBeepLog).toEqual([
        { MemberNumber: 20002, MemberName: "Friend" },
      ]);
    });

    it("blocks inline ShowBeepChat VOID/mod beeps in ChatRoomAppendChat while allowing friend beeps", () => {
      const win = window as any;
      win.Player.FriendList = [20002];
      Settings.instance.data.filterNonFriendBeeps = true;
      const downstreamAppend = vi.fn();
      mockSdk.hookFunction("ChatRoomAppendChat", 0, (args, next) => {
        downstreamAppend(args[0]);
        return next(args);
      });

      const makeBeepDiv = (sender: number, target: number) => {
        const div = document.createElement("div");
        div.className = "ChatMessage ChatMessageLocalMessage ChatMessageBeep";
        div.dataset.sender = String(sender);
        div.dataset.target = String(target);
        return div;
      };

      // WCE VOID beep (sender=Player.MemberNumber, target=Player.MemberNumber)
      mockSdk.triggerHook("ChatRoomAppendChat", [makeBeepDiv(10001, 10001)]);
      // Stranger beep
      mockSdk.triggerHook("ChatRoomAppendChat", [makeBeepDiv(99999, 10001)]);
      expect(downstreamAppend).not.toHaveBeenCalled();

      // Incoming friend beep & outgoing beep to friend
      mockSdk.triggerHook("ChatRoomAppendChat", [makeBeepDiv(20002, 10001)]);
      mockSdk.triggerHook("ChatRoomAppendChat", [makeBeepDiv(10001, 20002)]);
      expect(downstreamAppend).toHaveBeenCalledTimes(2);
    });
  });
});
