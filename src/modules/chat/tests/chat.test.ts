import { describe, it, expect, beforeEach } from "vitest";
import { ChatManager } from "../chat";
import { Settings } from "../../settings";
import { createMockModSDK } from "mockups/mod-sdk";
import { createMockCharacter } from "mockups/character";

describe("Chat Highlight Security & Mention Processing", () => {
  let mockSdk: ReturnType<typeof createMockModSDK>;

  beforeEach(() => {
    document.body.innerHTML = `<div id="TextAreaChatLog"></div>`;
    const win = window as any;

    win.Player = createMockCharacter({
      MemberNumber: 10001,
      Name: "Erin",
      Nickname: "",
      LabelColor: "#00ff88",
    });

    win.ChatRoomCharacter = [
      win.Player,
      createMockCharacter({
        MemberNumber: 20002,
        Name: "Attacker",
        LabelColor: "#ff5555",
      }),
    ];

    win.ElementIsScrolledToEnd = () => true;

    (Settings as any).instance = {
      data: {
        highlightMentions: true,
        highlightColor: "#FFFF00",
        colorMatchNames: true,
        capitalizeNames: true,
        customHighlightWords: "",
        ignorePhrases: "erin go bragh",
        browserNotifications: false,
      },
    };

    mockSdk = createMockModSDK();
    new ChatManager(mockSdk, {} as any);
  });

  const runChatLogHook = (text: string, type: string = "Whisper") => {
    const messageDiv = document.createElement("div");
    messageDiv.className = "ChatMessage";
    messageDiv.dataset.sender = "20002";

    const nameSpan = document.createElement("span");
    nameSpan.className = "ChatMessageName";
    nameSpan.textContent = "Attacker";
    messageDiv.appendChild(nameSpan);

    const contentSpan = document.createElement("span");
    contentSpan.className = "chat-room-message-content";
    contentSpan.textContent = text;
    messageDiv.appendChild(contentSpan);

    const hooks = mockSdk.getHooks("ChatRoomMessageDisplay");
    expect(hooks.length).toBeGreaterThan(0);

    return hooks[0].callback(
      [{ Type: type, Content: text }, "", 20002],
      () => messageDiv,
    ) as HTMLElement;
  };

  it("neutralizes HTML/XSS payloads when highlighting a mention", () => {
    const payload = `Erin <img src=x onerror="alert('XSS alert POC')">`;
    const result = runChatLogHook(payload, "Whisper");

    expect(result.querySelector("img")).toBeNull();
    expect(result.classList.contains("CRABS_mention_highlight")).toBe(true);

    const content = result.querySelector(".chat-room-message-content");
    expect(content?.textContent).toBe(payload);

    const highlightedSpan = content?.querySelector("span");
    expect(highlightedSpan?.textContent).toBe("Erin");
    expect(highlightedSpan?.style.fontWeight).toBe("bold");
  });

  it("auto-capitalizes matched names and preserves exclusion phrases", () => {
    const result = runChatLogHook(
      "hey erin, remember erin go bragh!",
      "Chat",
    );

    const content = result.querySelector(".chat-room-message-content");
    expect(content?.textContent).toBe("hey Erin, remember erin go bragh!");
    expect(content?.querySelectorAll("span").length).toBe(1);
  });
});
