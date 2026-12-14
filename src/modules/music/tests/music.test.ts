import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  MusicPlayer,
  parseSongBirdAnnouncement,
  deriveSongBirdLyricsUrl,
  parseSongBirdLyricsHtml,
  parseLrcText,
  findActiveLyricIndex,
  parseId3v2Tags,
  parseMetadataFromUrl,
  formatDuration,
} from "../index";
import { Drawer } from "@/modules/base";
import { createMockModSDK } from "mockups/mod-sdk";

/**
 * Helper to construct a minimal ID3v2.3 binary buffer for unit testing tag extraction.
 */
function buildId3v23Buffer(
  frames: Array<{ id: string; payload: Uint8Array }>,
): ArrayBuffer {
  let bodySize = 0;
  for (const f of frames) {
    bodySize += 10 + f.payload.length;
  }

  const out = new Uint8Array(10 + bodySize);
  // Header: "ID3", version 3.0, flags 0, synchsafe size
  out[0] = 0x49;
  out[1] = 0x44;
  out[2] = 0x33;
  out[3] = 3;
  out[4] = 0;
  out[5] = 0;
  out[6] = (bodySize >>> 21) & 0x7f;
  out[7] = (bodySize >>> 14) & 0x7f;
  out[8] = (bodySize >>> 7) & 0x7f;
  out[9] = bodySize & 0x7f;

  let offset = 10;
  for (const f of frames) {
    for (let i = 0; i < 4; i++) out[offset + i] = f.id.charCodeAt(i);
    const len = f.payload.length;
    out[offset + 4] = (len >>> 24) & 0xff;
    out[offset + 5] = (len >>> 16) & 0xff;
    out[offset + 6] = (len >>> 8) & 0xff;
    out[offset + 7] = len & 0xff;
    out[offset + 8] = 0;
    out[offset + 9] = 0;
    out.set(f.payload, offset + 10);
    offset += 10 + len;
  }

  return out.buffer;
}

function utf8TextFrame(text: string): Uint8Array {
  const encoded = new TextEncoder().encode(text);
  const payload = new Uint8Array(1 + encoded.length);
  payload[0] = 3; // UTF-8
  payload.set(encoded, 1);
  return payload;
}

describe("Music Metadata & Lyrics Parsers", () => {
  it("parses SongBird public emote announcement with lyrics URL", () => {
    const ann = parseSongBirdAnnouncement(
      '**♫ SongBird: Now playing "Daft Punk - Harder Better Faster Stronger" — Lyrics: https://cdn.example.com/sb/abc123def456_lyrics.html',
    );
    expect(ann).toEqual({
      artist: "Daft Punk",
      title: "Harder Better Faster Stronger",
      rawLabel: "Daft Punk - Harder Better Faster Stronger",
      lyricsUrl: "https://cdn.example.com/sb/abc123def456_lyrics.html",
    });
  });

  it("parses SongBird announcement without artist or lyrics URL", () => {
    const ann = parseSongBirdAnnouncement('♫ SongBird: Now playing "Midnight City"');
    expect(ann).toEqual({
      artist: "",
      title: "Midnight City",
      rawLabel: "Midnight City",
      lyricsUrl: "",
    });
    expect(parseSongBirdAnnouncement("Regular chat message")).toBeNull();
  });

  it("derives SongBird R2 lyrics URL only for /sb/<hash>.(mp3|mp4) paths", () => {
    expect(
      deriveSongBirdLyricsUrl("https://r2.example.com/sb/fd344a282dcc.mp3"),
    ).toBe("https://r2.example.com/sb/fd344a282dcc_lyrics.html");
    expect(
      deriveSongBirdLyricsUrl("https://other.example.com/music/song.mp3"),
    ).toBe("");
  });

  it("parses SongBird _lyrics.html document metadata and lyrics body", () => {
    const html = `<!doctype html><html><body><main>
      <h1>Rock &amp; Roll</h1>
      <p class="meta">Led Zeppelin · Led Zeppelin IV</p>
      <pre>[00:05.00] It&#39;s been a long time
[00:10.50] Since I rock and rolled</pre>
    </main></body></html>`;
    const doc = parseSongBirdLyricsHtml(html);
    expect(doc).toEqual({
      title: "Rock & Roll",
      artist: "Led Zeppelin",
      album: "Led Zeppelin IV",
      lyricsText: "[00:05.00] It's been a long time\n[00:10.50] Since I rock and rolled",
    });
  });

  it("parses synchronized LRC lyrics and finds the active line index", () => {
    const parsed = parseLrcText(
      "[00:12.50] Second line\n[00:04.00][00:25.00] Chorus line",
    );
    expect(parsed.synced).toBe(true);
    expect(parsed.lines).toHaveLength(3);
    expect(parsed.lines[0]).toEqual({ timeSec: 4, text: "Chorus line" });
    expect(parsed.lines[1]).toEqual({ timeSec: 12.5, text: "Second line" });
    expect(parsed.lines[2]).toEqual({ timeSec: 25, text: "Chorus line" });

    expect(findActiveLyricIndex(parsed.lines, 2)).toBe(-1);
    expect(findActiveLyricIndex(parsed.lines, 4)).toBe(0);
    expect(findActiveLyricIndex(parsed.lines, 15)).toBe(1);
    expect(findActiveLyricIndex(parsed.lines, 30)).toBe(2);
  });

  it("falls back to plain lyrics when fewer than 2 timestamps exist", () => {
    const parsed = parseLrcText("Line one\nLine two");
    expect(parsed.synced).toBe(false);
    expect(parsed.lines).toEqual([
      { timeSec: null, text: "Line one" },
      { timeSec: null, text: "Line two" },
    ]);
  });

  it("extracts ID3v2.3 title, artist, album, track number, and APIC artwork", () => {
    // APIC: encoding(0) + "image/png\0" + picType(3) + "\0" + [0x89, 0x50, 0x4e, 0x47]
    const mime = new TextEncoder().encode("image/png\0");
    const imgBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    const apic = new Uint8Array(1 + mime.length + 1 + 1 + imgBytes.length);
    apic[0] = 0;
    apic.set(mime, 1);
    apic[1 + mime.length] = 3; // front cover
    apic[1 + mime.length + 1] = 0; // empty description
    apic.set(imgBytes, 1 + mime.length + 2);

    const buf = buildId3v23Buffer([
      { id: "TIT2", payload: utf8TextFrame("Digital Love") },
      { id: "TPE1", payload: utf8TextFrame("Daft Punk") },
      { id: "TALB", payload: utf8TextFrame("Discovery") },
      { id: "TRCK", payload: utf8TextFrame("3/14") },
      { id: "APIC", payload: apic },
    ]);

    const tags = parseId3v2Tags(buf);
    expect(tags?.title).toBe("Digital Love");
    expect(tags?.artist).toBe("Daft Punk");
    expect(tags?.album).toBe("Discovery");
    expect(tags?.trackNumber).toBe("3/14");
    expect(tags?.artworkDataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it("extracts fallback metadata from URLs and formats durations", () => {
    expect(
      parseMetadataFromUrl("https://cdn.example.com/My%20Artist%20-%20Cool_Song.mp3"),
    ).toEqual({
      artist: "My Artist",
      title: "Cool Song",
    });
    expect(formatDuration(125)).toBe("2:05");
    expect(formatDuration(NaN)).toBe("--:--");
  });
});

describe("MusicPlayer Module Integration", () => {
  let mockSdk: ReturnType<typeof createMockModSDK>;

  beforeEach(() => {
    document.body.innerHTML = `<div id="TextAreaChatLog"></div>`;
    const win = window as any;
    win.ChatRoomData = { Name: "TestRoom", Custom: {} };
    win.Player = { AudioSettings: { MusicVolume: 0.65 } };
    win.AudioBackgroundMusic = {
      src: "",
      paused: true,
      currentTime: 0,
      duration: 180,
      volume: 0.65,
    };
    win.AudioBackgroundMusicPlay = vi.fn();
    win.AudioBackgroundMusicStop = vi.fn();
    win.AudioBackgroundMusicSetVolume = vi.fn();
    win.ChatRoomSync = vi.fn();
    win.ChatRoomSyncRoomProperties = vi.fn();
    win.ChatRoomLeave = vi.fn();
    win.ChatRoomMessageDisplay = vi.fn();
    win.ChatRoomSendLocal = vi.fn();

    mockSdk = createMockModSDK();
    vi.spyOn(Drawer, "setMusicButtonVisible").mockImplementation(() => {});
    vi.spyOn(Drawer, "toggle").mockImplementation(() => {});
    vi.spyOn(Drawer, "refresh").mockImplementation(() => {});
    vi.spyOn(Drawer, "isShowingMusic").mockReturnValue(false);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));
  });

  it("toggles Drawer music button visibility based on active room music", () => {
    const win = window as any;
    const player = new MusicPlayer(mockSdk.api);
    expect(player.getCurrentTrack()).toBeNull();

    win.ChatRoomData.Custom.MusicURL = "https://example.com/Artist%20-%20Track.mp3";
    expect(player.syncMusicState()).toBe(true);
    expect(Drawer.setMusicButtonVisible).toHaveBeenCalledWith(true);
    expect(player.getCurrentTrack()?.title).toBe("Track");

    const html = player.renderView();
    expect(html).toContain('aria-readonly="true"');
    expect(html).toContain("CRABS_Music_VolumeSlider");
    expect(html).toContain("CRABS_music_artwork_placeholder");

    win.ChatRoomData.Custom.MusicURL = "";
    expect(player.syncMusicState()).toBe(false);
    expect(Drawer.setMusicButtonVisible).toHaveBeenCalledWith(false);
  });

  it("replaces SongBird chat announcement with a clickable prompt card opening the music tab", () => {
    const player = new MusicPlayer(mockSdk.api);
    const chatLog = document.getElementById("TextAreaChatLog")!;
    const msgEl = document.createElement("div");
    msgEl.className = "ChatMessage";
    msgEl.textContent =
      '♫ SongBird: Now playing "Kavinsky - Nightcall" — Lyrics: https://r2.example.com/sb/1234567890ab_lyrics.html';
    chatLog.appendChild(msgEl);

    player.interceptLatestSongBirdChatMessage(msgEl.textContent);

    const card = msgEl.querySelector(".CRABS_songbird_chat_card") as HTMLElement;
    expect(card).toBeTruthy();
    expect(card.textContent).toContain("Nightcall");
    expect(card.textContent).toContain("Kavinsky");

    card.click();
    expect(Drawer.toggle).toHaveBeenCalledWith("music");
  });

  it("upgrades plain SongBird _lyrics.html lyrics to synced lyrics via LRCLIB", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("_lyrics.html")) {
        return {
          ok: true,
          text: async () =>
            "<h1>Loser</h1><p class=\"meta\">Beck · Mellow Gold</p><pre>Line one\nLine two</pre>",
        } as Response;
      }
      if (url.startsWith("https://lrclib.net/api/get")) {
        return {
          ok: true,
          json: async () => ({
            syncedLyrics: "[00:05.00] Line one\n[00:10.00] Line two",
          }),
        } as Response;
      }
      return { ok: false, status: 404 } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);

    const win = window as any;
    win.ChatRoomData.Custom.MusicURL = "https://r2.example.com/sb/abcdef123456.mp3";
    const player = new MusicPlayer(mockSdk.api);
    await new Promise((r) => setTimeout(r, 20));

    const track = player.getCurrentTrack();
    expect(track?.album).toBe("Mellow Gold");
    expect(track?.lyrics?.synced).toBe(true);
    expect(track?.lyrics?.lines[0]).toEqual({ timeSec: 5, text: "Line one" });
  });

  it("updates active track lyrics live when songbird:lyrics-updated event fires", () => {
    const win = window as any;
    win.ChatRoomData.Custom.MusicURL = "https://r2.example.com/sb/abcdef123456.mp3";
    const player = new MusicPlayer(mockSdk.api);
    vi.mocked(Drawer.isShowingMusic).mockReturnValue(true);

    window.dispatchEvent(
      new CustomEvent("songbird:lyrics-updated", {
        detail: {
          url: "https://r2.example.com/sb/abcdef123456.mp3",
          lyricsUrl: "https://r2.example.com/sb/abcdef123456_lyrics.html",
          lyrics: "[00:02.00] Updated first line\n[00:06.00] Updated second line",
        },
      }),
    );

    const track = player.getCurrentTrack();
    expect(track?.lyrics?.synced).toBe(true);
    expect(track?.lyrics?.lines[0]).toEqual({
      timeSec: 2,
      text: "Updated first line",
    });
    expect(Drawer.refresh).toHaveBeenCalled();
  });

  it("updates active track metadata and artwork live when songbird:metadata-updated fires", () => {
    const win = window as any;
    win.ChatRoomData.Custom.MusicURL = "https://r2.example.com/sb/abcdef123456.mp3";
    const player = new MusicPlayer(mockSdk.api);
    vi.mocked(Drawer.isShowingMusic).mockReturnValue(true);

    window.dispatchEvent(
      new CustomEvent("songbird:metadata-updated", {
        detail: {
          url: "https://r2.example.com/sb/abcdef123456.mp3",
          title: "Edited Title",
          artist: "Edited Artist",
          album: "Edited Album",
          artworkUrl: "data:image/png;base64,AAAA",
        },
      }),
    );

    const track = player.getCurrentTrack();
    expect(track?.title).toBe("Edited Title");
    expect(track?.artist).toBe("Edited Artist");
    expect(track?.album).toBe("Edited Album");
    expect(track?.artworkUrl).toBe("data:image/png;base64,AAAA");
    expect(Drawer.refresh).toHaveBeenCalled();
  });
});
