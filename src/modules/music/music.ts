/**
 * CRABS Music Player & SongBird Integration Module
 *
 * Provides a read-only room music player tab inside the CRABS Drawer with:
 * - Automatic SongBird and generic BC room audio metadata discovery
 * - Album art display (embedded ID3v2 APIC with built-in vinyl/music SVG placeholder)
 * - Read-only playback progress bar and elapsed/duration clock
 * - Interactive BC Music Volume slider and mute toggle
 * - Synchronized LRC and plain lyrics display with live auto-scrolling
 * - Styled, clickable SongBird chat prompt replacement that opens the Music tab
 *
 * @module music/music
 */

import { CRABS_Base, Drawer } from "../base";
import type { ModSDKModAPI } from "bondage-club-mod-sdk";
import "./templates/music.css";
import musicTemplate from "./templates/music.html";
import locales from "./i18n.json";
import {
  deriveSongBirdLyricsUrl,
  findActiveLyricIndex,
  formatDuration,
  parseId3v2Tags,
  parseLrcText,
  parseMetadataFromUrl,
  parseSongBirdAnnouncement,
  parseSongBirdLyricsHtml,
} from "./metadata";
import type { MusicTrackMetadata, SongBirdAnnouncement } from "./types";

/** SVG placeholder rendered when a track has no embedded or external album artwork. */
const ARTWORK_PLACEHOLDER_SVG = `<div class="CRABS_music_artwork_placeholder" aria-hidden="true">
  <svg viewBox="0 0 64 64" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="32" cy="32" r="26" opacity="0.35"/>
    <circle cx="32" cy="32" r="8" opacity="0.5"/>
    <path d="M37 36V19l12-3v15"/>
    <circle cx="33" cy="37" r="4" fill="currentColor"/>
    <circle cx="45" cy="32" r="4" fill="currentColor"/>
  </svg>
</div>`;

/** Inline SVG icon for audible volume state. */
const VOLUME_ON_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;

/** Inline SVG icon for muted volume state. */
const VOLUME_MUTE_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;

/** Inline SVG music note icon for SongBird chat prompt cards. */
const CHAT_CARD_ICON_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`;

/** Maximum byte range requested when probing ID3v2 headers from an MP3 stream (512 KB). */
const ID3_PROBE_BYTES = 524288;

/** Playback UI refresh interval in milliseconds while the Music tab is mounted. */
const SYNC_INTERVAL_MS = 200;

/** Cooldown duration in milliseconds to pause lyric auto-scroll after manual user scrolling. */
const MANUAL_SCROLL_COOLDOWN_MS = 4000;

/**
 * Escapes HTML special characters for safe interpolation into template strings.
 *
 * @param {string} raw - Unescaped text.
 * @returns {string} HTML-safe string.
 */
function escapeHtml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * MusicPlayer module integrating SongBird and native Bondage Club room music
 * into the CRABS Drawer and chat log.
 *
 * @extends CRABS_Base
 */
export class MusicPlayer extends CRABS_Base {
  /** Singleton reference for external inspection/testing. */
  public static instance: MusicPlayer | null = null;

  /** Metadata for the currently playing room track, or null when silent. */
  private currentTrack: MusicTrackMetadata | null = null;

  /** Most recent SongBird announcement received before/alongside a URL change. */
  private pendingAnnouncement: SongBirdAnnouncement | null = null;

  /** Cache of enriched metadata keyed by audio URL to avoid redundant network probes. */
  private metadataCache = new Map<string, MusicTrackMetadata>();

  /** Tracks whether a metadata/lyrics enrichment fetch is in progress for the current URL. */
  private isLoadingLyrics: boolean = false;

  /** Active playback synchronization timer handle. */
  private syncTimer: ReturnType<typeof setInterval> | null = null;

  /** Last highlighted lyric index to avoid redundant DOM mutations and scrolls. */
  private lastActiveLyricIdx: number = -1;

  /** Timestamp until which lyric auto-scrolling is paused due to manual user scrolling. */
  private manualScrollUntil: number = 0;

  /** Last non-zero volume (0..1) remembered for mute/unmute toggling. */
  private lastNonZeroVolume: number = 0.5;

  /** Last observed music-active boolean to prevent redundant drawer header updates. */
  private lastMusicActive: boolean = false;

  /** Last observed SongBird chat card element so album metadata can hydrate asynchronously. */
  private lastChatCardEl: HTMLElement | null = null;

  /**
   * Initializes the MusicPlayer module, registers the Drawer view, and attaches game hooks.
   *
   * @param {ModSDKModAPI} CRABS - The ModSDK API instance.
   */
  constructor(CRABS: ModSDKModAPI) {
    super(CRABS, "music", locales);
    MusicPlayer.instance = this;

    this.registerDrawerView();
    this.setupHooks();
    this.syncMusicState();
  }

  /**
   * Registers the `"music"` view with the CRABS Drawer.
   *
   * @private
   */
  private registerDrawerView(): void {
    Drawer.registerView({
      id: "music",
      title: () => this.t("music.title"),
      render: () => this.renderView(),
      onMount: (root: HTMLElement) => this.onMount(root),
      onDeactivate: () => this.stopPlaybackSync(),
      showSort: false,
      showLayout: false,
    });
  }

  /**
   * Attaches Bondage Club hooks for room music playback, room lifecycle, and SongBird chat messages.
   *
   * @private
   */
  private setupHooks(): void {
    this.safeHook("AudioBackgroundMusicPlay", 10, (args, next) => {
      const result = next(args);
      const url = typeof args[0] === "string" ? args[0].trim() : "";
      if (url) {
        this.activateTrack(url);
      } else {
        this.clearTrack();
      }
      return result;
    });

    this.safeHook("AudioBackgroundMusicStop", 10, (args, next) => {
      const result = next(args);
      this.syncMusicState();
      return result;
    });

    this.safeHook("ChatRoomSync", 10, (args, next) => {
      const result = next(args);
      this.syncMusicState();
      return result;
    });

    this.safeHook("ChatRoomSyncRoomProperties", 10, (args, next) => {
      const result = next(args);
      this.syncMusicState();
      return result;
    });

    const globalWin = window as any;
    if (typeof globalWin.ChatRoomLeave === "function") {
      this.safeHook("ChatRoomLeave", 10, (args, next) => {
        const result = next(args);
        this.clearTrack();
        this.pendingAnnouncement = null;
        this.lastChatCardEl = null;
        return result;
      });
    }

    // Replace public SongBird emote announcements with a clickable CRABS prompt card
    this.safeHook("ChatRoomMessageDisplay", 15, (args, next) => {
      const result = next(args);
      const data = args[0];
      const content = typeof data?.Content === "string" ? data.Content : "";
      if (content.includes("SongBird:") && content.includes("Now playing")) {
        this.interceptLatestSongBirdChatMessage(content);
      }
      return result;
    });

    // Replace local SongBird announcements (`ChatRoomSendLocal`) with the same card
    this.safeHook("ChatRoomSendLocal", 15, (args, next) => {
      const result = next(args);
      const msg = typeof args[0] === "string" ? args[0] : "";
      if (msg.includes("SongBird:") && msg.includes("Now playing")) {
        this.interceptLatestSongBirdChatMessage(msg);
      }
      return result;
    });
    // Listen for live track metadata & artwork edits pushed from the SongBird userscript
    window.addEventListener("songbird:metadata-updated", (ev: Event) => {
      const detail = (ev as CustomEvent<{
        url?: string;
        title?: string;
        artist?: string;
        album?: string;
        artworkUrl?: string;
        lyricsUrl?: string;
      }>).detail;
      if (!detail || !this.currentTrack) return;
      if (detail.url && detail.url !== this.currentTrack.url) return;

      this.currentTrack.source = "songbird";
      if (typeof detail.title === "string" && detail.title) {
        this.currentTrack.title = detail.title;
      }
      if (typeof detail.artist === "string") {
        this.currentTrack.artist = detail.artist;
      }
      if (typeof detail.album === "string") {
        this.currentTrack.album = detail.album;
      }
      if (typeof detail.artworkUrl === "string") {
        this.currentTrack.artworkUrl = detail.artworkUrl;
      }
      if (typeof detail.lyricsUrl === "string" && detail.lyricsUrl) {
        this.currentTrack.lyricsUrl = detail.lyricsUrl;
      }

      this.metadataCache.set(this.currentTrack.url, { ...this.currentTrack });
      this.hydrateLastChatCard(this.currentTrack);
      this.refreshIfViewingMusic();
    });

        // Listen for live lyric edits/syncs pushed from the SongBird userscript
    window.addEventListener("songbird:lyrics-updated", (ev: Event) => {
      const detail = (ev as CustomEvent<{
        url?: string;
        lyricsUrl?: string;
        lyrics?: string;
      }>).detail;
      if (!detail || !this.currentTrack) return;
      if (detail.url && detail.url !== this.currentTrack.url) return;

      this.currentTrack.source = "songbird";
      if (typeof detail.lyricsUrl === "string" && detail.lyricsUrl) {
        this.currentTrack.lyricsUrl = detail.lyricsUrl;
      }

      const rawLyrics = typeof detail.lyrics === "string" ? detail.lyrics : "";
      if (rawLyrics.trim()) {
        const parsed = parseLrcText(rawLyrics);
        this.currentTrack.lyrics = parsed.lines.length > 0 ? parsed : null;
      } else {
        this.currentTrack.lyrics = null;
      }

      this.lastActiveLyricIdx = -1;
      this.metadataCache.set(this.currentTrack.url, { ...this.currentTrack });
      this.refreshIfViewingMusic();
    });
  }

  /**
   * Returns the active room music URL from BC globals if music is currently configured or playing.
   *
   * @private
   * @returns {string} Active audio URL or empty string.
   */
  private getActiveRoomMusicUrl(): string {
    const globalWin = window as any;
    const roomUrl =
      typeof globalWin.ChatRoomData?.Custom?.MusicURL === "string"
        ? globalWin.ChatRoomData.Custom.MusicURL.trim()
        : "";

    if (roomUrl) return roomUrl;

    const audio = globalWin.AudioBackgroundMusic as HTMLAudioElement | undefined;
    if (audio && audio.src && !audio.paused) {
      return audio.src.trim();
    }

    return "";
  }

  /**
   * Checks whether room music is currently active and updates Drawer header button visibility.
   *
   * @public
   * @returns {boolean} True if music is currently playing/configured in the room.
   */
  public syncMusicState(): boolean {
    const url = this.getActiveRoomMusicUrl();
    if (url) {
      this.activateTrack(url);
      return true;
    }

    this.clearTrack();
    return false;
  }

  /**
   * Returns the currently tracked music metadata, if any.
   *
   * @public
   * @returns {MusicTrackMetadata | null} Active track metadata.
   */
  public getCurrentTrack(): MusicTrackMetadata | null {
    return this.currentTrack;
  }

  /**
   * Updates the Drawer music tab icon visibility and exits the Music tab if playback stopped.
   *
   * @private
   * @param {boolean} active - Whether music is active in the room.
   */
  private setMusicActive(active: boolean): void {
    if (this.lastMusicActive !== active) {
      this.lastMusicActive = active;
      Drawer.setMusicButtonVisible(active);
      if (!active && Drawer.isShowingMusic()) {
        Drawer.setShowingMusic(false);
        Drawer.refresh();
      }
    }
  }

  /**
   * Clears the active track state and hides the Music tab button.
   *
   * @private
   */
  private clearTrack(): void {
    this.stopPlaybackSync();
    this.currentTrack = null;
    this.lastActiveLyricIdx = -1;
    this.isLoadingLyrics = false;
    this.setMusicActive(false);
  }

  /**
   * Activates a room audio URL, populates initial metadata, and triggers async enrichment.
   *
   * @private
   * @param {string} url - Audio track URL.
   */
  private activateTrack(url: string): void {
    this.setMusicActive(true);

    if (this.currentTrack?.url === url) {
      if (this.pendingAnnouncement) {
        this.applyAnnouncementToTrack(this.currentTrack, this.pendingAnnouncement);
        this.pendingAnnouncement = null;
        this.refreshIfViewingMusic();
      }
      return;
    }

    this.lastActiveLyricIdx = -1;

    const cached = this.metadataCache.get(url);
    if (cached) {
      this.currentTrack = { ...cached };
      if (this.pendingAnnouncement) {
        this.applyAnnouncementToTrack(this.currentTrack, this.pendingAnnouncement);
        this.pendingAnnouncement = null;
      }
      this.refreshIfViewingMusic();
      return;
    }

    const derivedLyricsUrl = deriveSongBirdLyricsUrl(url);
    const fallback = parseMetadataFromUrl(url);
    const audio = (window as any).AudioBackgroundMusic as
      | HTMLAudioElement
      | undefined;
    const durationSec =
      audio && Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : 0;

    const track: MusicTrackMetadata = {
      url,
      title: fallback.title || this.t("music.unknown_title"),
      artist: fallback.artist,
      album: "",
      trackNumber: "",
      artworkUrl: "",
      lyricsUrl: derivedLyricsUrl,
      durationSec,
      source: derivedLyricsUrl ? "songbird" : "room",
      lyrics: null,
    };

    if (this.pendingAnnouncement) {
      this.applyAnnouncementToTrack(track, this.pendingAnnouncement);
      this.pendingAnnouncement = null;
    }

    this.currentTrack = track;
    this.metadataCache.set(url, track);
    this.refreshIfViewingMusic();

    void this.enrichTrackMetadata(track);
  }

  /**
   * Merges a parsed SongBird chat announcement into a track metadata object.
   *
   * @private
   * @param {MusicTrackMetadata} track - Target track metadata.
   * @param {SongBirdAnnouncement} ann - Parsed SongBird announcement.
   */
  private applyAnnouncementToTrack(
    track: MusicTrackMetadata,
    ann: SongBirdAnnouncement,
  ): void {
    track.source = "songbird";
    if (ann.title) track.title = ann.title;
    if (ann.artist) track.artist = ann.artist;
    if (ann.lyricsUrl) track.lyricsUrl = ann.lyricsUrl;
  }

  /**
   * Asynchronously enriches track metadata with ID3v2 tags, SongBird lyrics HTML,
   * and optional LRCLIB fallback lyrics.
   *
   * @private
   * @param {MusicTrackMetadata} track - Track metadata object to enrich in place.
   * @returns {Promise<void>}
   */
  private async enrichTrackMetadata(track: MusicTrackMetadata): Promise<void> {
    const targetUrl = track.url;
    this.isLoadingLyrics = true;
    this.refreshIfViewingMusic();

    try {
      // 1. Fetch SongBird hosted lyrics HTML first (authoritative title/artist/album; plain lyrics fallback)
      if (track.lyricsUrl) {
        await this.fetchSongBirdLyrics(track);
      }

      // 2. Probe ID3v2 header bytes for artwork, track #, and any missing tags/synced lyrics
      await this.fetchId3Metadata(track);

      // 3. Upgrade plain lyrics (SongBird _lyrics.html strips LRC timestamps) or fill missing lyrics via LRCLIB
      if (
        !track.lyrics?.synced &&
        track.title &&
        track.title !== this.t("music.unknown_title")
      ) {
        await this.fetchLrcLibFallback(track);
      }
    } catch {
      // Network/CORS errors are expected for arbitrary room music hosts
    } finally {
      if (this.currentTrack?.url === targetUrl) {
        this.isLoadingLyrics = false;
        this.metadataCache.set(targetUrl, { ...track });
        this.hydrateLastChatCard(track);
        this.refreshIfViewingMusic();
      }
    }
  }

  /**
   * Attempts a partial HTTP Range fetch to extract ID3v2 metadata and album art from an MP3 URL.
   *
   * @private
   * @param {MusicTrackMetadata} track - Track metadata object to populate.
   * @returns {Promise<void>}
   */
  private async fetchId3Metadata(track: MusicTrackMetadata): Promise<void> {
    if (typeof fetch !== "function") return;
    try {
      const response = await fetch(track.url, {
        headers: { Range: `bytes=0-${ID3_PROBE_BYTES - 1}` },
      });
      if (!response.ok && response.status !== 206) return;

      const buffer = await response.arrayBuffer();
      const id3 = parseId3v2Tags(buffer);
      if (!id3) return;

      if (id3.title) track.title = id3.title;
      if (id3.artist) track.artist = id3.artist;
      if (id3.album) track.album = id3.album;
      if (id3.trackNumber) track.trackNumber = id3.trackNumber;
      if (id3.artworkDataUrl) track.artworkUrl = id3.artworkDataUrl;
      if (id3.lyricsText && !track.lyrics?.synced) {
        const parsed = parseLrcText(id3.lyricsText);
        if (parsed.lines.length > 0 && (parsed.synced || !track.lyrics)) {
          track.lyrics = parsed;
        }
      }
    } catch {
      // Silently ignore CORS-blocked audio hosts
    }
  }

  /**
   * Fetches and parses a SongBird `_lyrics.html` document.
   *
   * @private
   * @param {MusicTrackMetadata} track - Track metadata object to populate.
   * @returns {Promise<void>}
   */
  private async fetchSongBirdLyrics(track: MusicTrackMetadata): Promise<void> {
    if (typeof fetch !== "function" || !track.lyricsUrl) return;
    try {
      const response = await fetch(track.lyricsUrl, { cache: "no-store" });
      if (!response.ok) return;

      const html = await response.text();
      const doc = parseSongBirdLyricsHtml(html);
      if (!doc) return;

      track.source = "songbird";
      if (doc.title) track.title = doc.title;
      if (doc.artist) track.artist = doc.artist;
      if (doc.album) track.album = doc.album;
      if (doc.lyricsText && !track.lyrics?.synced) {
        const parsed = parseLrcText(doc.lyricsText);
        if (parsed.lines.length > 0 && (parsed.synced || !track.lyrics)) {
          track.lyrics = parsed;
        }
      }
    } catch {
      // Ignore unreachable or missing lyrics pages
    }
  }

  /**
   * Queries LRCLIB for synchronized or plain lyrics when neither SongBird nor ID3v2 provided them.
   *
   * @private
   * @param {MusicTrackMetadata} track - Track metadata object to populate.
   * @returns {Promise<void>}
   */
  private async fetchLrcLibFallback(track: MusicTrackMetadata): Promise<void> {
    if (typeof fetch !== "function" || !track.title) return;
    try {
      const params = new URLSearchParams({ track_name: track.title });
      if (track.artist) params.set("artist_name", track.artist);
      if (track.album) params.set("album_name", track.album);

      const response = await fetch(
        `https://lrclib.net/api/get?${params.toString()}`,
      );
      if (!response.ok) return;

      const data = await response.json();
      const rawLyrics = data?.syncedLyrics || data?.plainLyrics || "";
      if (rawLyrics) {
        const parsed = parseLrcText(rawLyrics);
        if (parsed.lines.length > 0 && (parsed.synced || !track.lyrics)) {
          track.lyrics = parsed;
        }
      }
      if (!track.album && typeof data?.albumName === "string") {
        track.album = data.albumName;
      }
    } catch {
      // Ignore LRCLIB lookup failures
    }
  }

  /**
   * Intercepts the most recently appended SongBird chat message in `#TextAreaChatLog`,
   * extracts its metadata, and replaces the raw text with a clickable CRABS prompt card.
   *
   * @public
   * @param {string} rawMessage - Raw message string from `ChatRoomMessageDisplay` or `ChatRoomSendLocal`.
   */
  public interceptLatestSongBirdChatMessage(rawMessage: string): void {
    const chatLog = document.getElementById("TextAreaChatLog");
    const lastMsg = chatLog?.lastElementChild as HTMLElement | null;

    const anchorHref =
      lastMsg?.querySelector("a[href]")?.getAttribute("href") || "";
    const textToParse = lastMsg?.textContent || rawMessage;
    const announcement = parseSongBirdAnnouncement(textToParse, anchorHref);
    if (!announcement) return;

    // Feed announcement into active or upcoming track state
    if (this.currentTrack) {
      this.applyAnnouncementToTrack(this.currentTrack, announcement);
      this.metadataCache.set(this.currentTrack.url, { ...this.currentTrack });
      if (announcement.lyricsUrl && !this.currentTrack.lyrics?.synced) {
        void this.enrichTrackMetadata(this.currentTrack);
      } else {
        this.refreshIfViewingMusic();
      }
    } else {
      this.pendingAnnouncement = announcement;
    }

    if (!lastMsg || lastMsg.dataset.crabsSongbirdCard === "true") return;

    const card = this.buildSongBirdChatCard(
      announcement.title,
      announcement.artist,
      this.currentTrack?.album || "",
    );

    lastMsg.dataset.crabsSongbirdCard = "true";
    lastMsg.innerHTML = "";
    lastMsg.appendChild(card);
    this.lastChatCardEl = card;
  }

  /**
   * Builds a clickable DOM card that replaces raw SongBird chat announcements.
   *
   * @private
   * @param {string} title - Track title.
   * @param {string} artist - Track artist.
   * @param {string} album - Track album (if already known).
   * @returns {HTMLElement} Interactive chat card element.
   */
  private buildSongBirdChatCard(
    title: string,
    artist: string,
    album: string,
  ): HTMLElement {
    const card = document.createElement("div");
    card.className = "CRABS_songbird_chat_card";
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.title = this.t("music.chat_open_player");

    const subtitle = [artist, album].filter(Boolean).join(" · ");

    card.innerHTML = `
      <div class="CRABS_songbird_chat_icon">${CHAT_CARD_ICON_SVG}</div>
      <div class="CRABS_songbird_chat_info">
        <div class="CRABS_songbird_chat_eyebrow">♫ ${escapeHtml(this.t("music.source_songbird"))} · ${escapeHtml(this.t("music.chat_now_playing"))}</div>
        <div class="CRABS_songbird_chat_title">${escapeHtml(title || this.t("music.unknown_title"))}</div>
        <div class="CRABS_songbird_chat_sub">${escapeHtml(subtitle)}</div>
      </div>
      <div class="CRABS_songbird_chat_cta">${escapeHtml(this.t("music.chat_open_player"))}</div>
    `;

    const openPlayer = (ev: Event) => {
      ev.preventDefault();
      ev.stopPropagation();
      this.syncMusicState();
      Drawer.toggle("music");
    };

    card.addEventListener("click", openPlayer);
    card.addEventListener("keydown", (ev: KeyboardEvent) => {
      if (ev.key === "Enter" || ev.key === " ") {
        openPlayer(ev);
      }
    });

    return card;
  }

  /**
   * Updates the subtitle on the most recent SongBird chat card once album metadata finishes loading.
   *
   * @private
   * @param {MusicTrackMetadata} track - Enriched track metadata.
   */
  private hydrateLastChatCard(track: MusicTrackMetadata): void {
    if (!this.lastChatCardEl || !this.lastChatCardEl.isConnected) return;
    const titleEl = this.lastChatCardEl.querySelector(".CRABS_songbird_chat_title");
    if (titleEl && track.title) {
      titleEl.textContent = track.title;
    }
    const subEl = this.lastChatCardEl.querySelector(".CRABS_songbird_chat_sub");
    if (subEl) {
      subEl.textContent = [track.artist, track.album].filter(Boolean).join(" · ");
    }
  }

  /**
   * Reads the player's current BC music volume (0..1).
   *
   * @private
   * @returns {number} Clamped volume between 0 and 1.
   */
  private getMusicVolume(): number {
    const globalWin = window as any;
    const raw =
      globalWin.Player?.AudioSettings?.MusicVolume ??
      globalWin.AudioBackgroundMusic?.volume ??
      1;
    return Math.max(0, Math.min(1, Number.isFinite(raw) ? raw : 1));
  }

  /**
   * Updates BC's built-in music volume immediately and optionally persists it to the server.
   *
   * @private
   * @param {number} volume - Normalized volume (0..1).
   * @param {boolean} [persist=false] - Whether to queue an `AccountUpdate` for `AudioSettings`.
   */
  private setMusicVolume(volume: number, persist: boolean = false): void {
    const clamped = Math.max(0, Math.min(1, volume));
    if (clamped > 0) {
      this.lastNonZeroVolume = clamped;
    }

    const globalWin = window as any;
    if (globalWin.Player?.AudioSettings) {
      globalWin.Player.AudioSettings.MusicVolume = clamped;
    }

    if (typeof globalWin.AudioBackgroundMusicSetVolume === "function") {
      globalWin.AudioBackgroundMusicSetVolume(clamped);
    } else if (globalWin.AudioBackgroundMusic) {
      globalWin.AudioBackgroundMusic.volume = clamped;
    }

    if (persist && globalWin.Player?.AudioSettings) {
      globalWin.ServerAccountUpdate?.QueueData?.({
        AudioSettings: globalWin.Player.AudioSettings,
      });
    }
  }

  /**
   * Refreshes the Drawer only when the Music tab is currently displayed.
   *
   * @private
   */
  private refreshIfViewingMusic(): void {
    if (Drawer.isShowingMusic()) {
      Drawer.refresh();
    }
  }

  /**
   * Renders the Music Player tab HTML using `music.html`.
   *
   * @public
   * @returns {string} Compiled HTML string for the drawer view.
   */
  public renderView(): string {
    const track = this.currentTrack;
    if (!track) {
      return `<div class="CRABS_music_view"><div class="CRABS_music_lyrics_empty">${escapeHtml(this.t("music.no_music"))}</div></div>`;
    }

    const audio = (window as any).AudioBackgroundMusic as
      | HTMLAudioElement
      | undefined;
    const currentSec =
      audio && Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const durationSec =
      audio && Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : track.durationSec;
    const progressPercent =
      durationSec > 0
        ? Math.max(0, Math.min(100, (currentSec / durationSec) * 100))
        : 0;

    const vol = this.getMusicVolume();
    const volPercent = Math.round(vol * 100);

    const artworkHtml = track.artworkUrl
      ? `<img src="${escapeHtml(track.artworkUrl)}" alt="${escapeHtml(track.album || track.title)}" />`
      : ARTWORK_PLACEHOLDER_SVG;

    const isSongBird = track.source === "songbird";
    const trackLabel = track.trackNumber
      ? this.t("music.track_prefix", { num: track.trackNumber })
      : "";

    let lyricsContent = "";
    let lyricsBadgeLabel = "";
    let lyricsBadgeClass = "";
    let lyricsBadgeStyle = "display: none;";

    if (track.lyrics && track.lyrics.lines.length > 0) {
      lyricsBadgeLabel = track.lyrics.synced
        ? this.t("music.lyrics_synced")
        : this.t("music.lyrics_plain");
      lyricsBadgeClass = track.lyrics.synced
        ? "CRABS_music_badge_synced"
        : "CRABS_music_badge_muted";
      lyricsBadgeStyle = "";

      lyricsContent = track.lyrics.lines
        .map(
          (line, idx) =>
            `<div class="CRABS_music_lyric_line${track.lyrics?.synced ? " synced" : ""}" data-idx="${idx}">${escapeHtml(line.text || "\u00A0")}</div>`,
        )
        .join("");
    } else if (this.isLoadingLyrics) {
      lyricsContent = `<div class="CRABS_music_lyrics_empty">${escapeHtml(this.t("music.lyrics_loading"))}</div>`;
    } else {
      lyricsContent = `<div class="CRABS_music_lyrics_empty">${escapeHtml(this.t("music.lyrics_empty"))}</div>`;
    }

    const templateVars = {
      Artwork: artworkHtml,
      SourceBadgeClass: isSongBird ? "CRABS_music_badge_songbird" : "",
      SourceLabel: escapeHtml(
        isSongBird ? this.t("music.source_songbird") : this.t("music.source_room"),
      ),
      TrackBadgeStyle: trackLabel ? "" : "display: none;",
      TrackLabel: escapeHtml(trackLabel),
      Title: escapeHtml(track.title || this.t("music.unknown_title")),
      Artist: escapeHtml(track.artist || this.t("music.unknown_artist")),
      Album: escapeHtml(track.album || this.t("music.unknown_album")),
      ProgressPercent: progressPercent.toFixed(2),
      CurrentTime: formatDuration(currentSec),
      Duration: formatDuration(durationSec > 0 ? durationSec : NaN),
      MuteTooltip: escapeHtml(this.t("music.mute_tooltip")),
      VolumeIcon: volPercent === 0 ? VOLUME_MUTE_SVG : VOLUME_ON_SVG,
      VolumeLabel: escapeHtml(this.t("music.volume_label")),
      VolumePercent: String(volPercent),
      LyricsHeader: escapeHtml(this.t("music.lyrics_header")),
      LyricsBadgeClass: lyricsBadgeClass,
      LyricsBadgeStyle: lyricsBadgeStyle,
      LyricsBadgeLabel: escapeHtml(lyricsBadgeLabel),
      LyricsContent: lyricsContent,
    };

    return this.template(musicTemplate, templateVars, false);
  }

  /**
   * Binds interactive volume controls, manual-scroll cooldown, and live playback sync
   * after the Music Player DOM is mounted into the Drawer.
   *
   * @private
   * @param {HTMLElement} root - Drawer root element.
   */
  private onMount(root: HTMLElement): void {
    this.stopPlaybackSync();
    this.lastActiveLyricIdx = -1;

    const slider = root.querySelector(
      "#CRABS_Music_VolumeSlider",
    ) as HTMLInputElement | null;
    const valueEl = root.querySelector(
      "#CRABS_Music_VolumeValue",
    ) as HTMLElement | null;
    const muteBtn = root.querySelector(
      "#CRABS_Music_MuteBtn",
    ) as HTMLButtonElement | null;
    const lyricsBody = root.querySelector(
      "#CRABS_Music_LyricsBody",
    ) as HTMLElement | null;

    const syncVolumeUI = (pct: number) => {
      if (slider) slider.value = String(pct);
      if (valueEl) valueEl.textContent = `${pct}%`;
      if (muteBtn) muteBtn.innerHTML = pct === 0 ? VOLUME_MUTE_SVG : VOLUME_ON_SVG;
    };

    if (slider) {
      slider.addEventListener("input", () => {
        const pct = Math.max(0, Math.min(100, parseInt(slider.value, 10) || 0));
        this.setMusicVolume(pct / 100, false);
        syncVolumeUI(pct);
      });
      slider.addEventListener("change", () => {
        const pct = Math.max(0, Math.min(100, parseInt(slider.value, 10) || 0));
        this.setMusicVolume(pct / 100, true);
        syncVolumeUI(pct);
      });
    }

    if (muteBtn) {
      muteBtn.addEventListener("click", () => {
        const current = this.getMusicVolume();
        const nextVol = current > 0 ? 0 : this.lastNonZeroVolume || 0.5;
        this.setMusicVolume(nextVol, true);
        syncVolumeUI(Math.round(nextVol * 100));
      });
    }

    if (lyricsBody) {
      const pauseAutoScroll = () => {
        this.manualScrollUntil = Date.now() + MANUAL_SCROLL_COOLDOWN_MS;
      };
      lyricsBody.addEventListener("wheel", pauseAutoScroll, { passive: true });
      lyricsBody.addEventListener("touchstart", pauseAutoScroll, {
        passive: true,
      });
    }

    this.updatePlaybackTick(root);
    this.syncTimer = setInterval(() => {
      if (!Drawer.isShowingMusic()) {
        this.stopPlaybackSync();
        return;
      }
      this.updatePlaybackTick(root);
    }, SYNC_INTERVAL_MS);
  }

  /**
   * Stops the active playback synchronization timer.
   *
   * @private
   */
  private stopPlaybackSync(): void {
    if (this.syncTimer !== null) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  /**
   * Surgically updates elapsed time, duration, read-only progress bar, and active LRC lyric line.
   *
   * @private
   * @param {HTMLElement} root - Drawer root element.
   */
  private updatePlaybackTick(root: HTMLElement): void {
    const audio = (window as any).AudioBackgroundMusic as
      | HTMLAudioElement
      | undefined;
    const track = this.currentTrack;
    if (!track) return;

    const currentSec =
      audio && Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const durationSec =
      audio && Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : track.durationSec;

    if (durationSec > 0 && track.durationSec !== durationSec) {
      track.durationSec = durationSec;
    }

    const progressPercent =
      durationSec > 0
        ? Math.max(0, Math.min(100, (currentSec / durationSec) * 100))
        : 0;

    const fillEl = root.querySelector(
      "#CRABS_Music_ProgressFill",
    ) as HTMLElement | null;
    const trackBarEl = fillEl?.parentElement;
    const curTimeEl = root.querySelector("#CRABS_Music_CurrentTime");
    const durEl = root.querySelector("#CRABS_Music_Duration");

    if (fillEl) fillEl.style.width = `${progressPercent.toFixed(2)}%`;
    if (trackBarEl) {
      trackBarEl.setAttribute("aria-valuenow", String(Math.round(progressPercent)));
    }
    if (curTimeEl) curTimeEl.textContent = formatDuration(currentSec);
    if (durEl) {
      durEl.textContent = formatDuration(durationSec > 0 ? durationSec : NaN);
    }

    // Highlight & auto-scroll synced lyrics
    if (track.lyrics?.synced && track.lyrics.lines.length > 0) {
      const activeIdx = findActiveLyricIndex(track.lyrics.lines, currentSec);
      if (activeIdx !== this.lastActiveLyricIdx) {
        this.lastActiveLyricIdx = activeIdx;
        const lyricsBody = root.querySelector(
          "#CRABS_Music_LyricsBody",
        ) as HTMLElement | null;
        if (lyricsBody) {
          const lineEls = lyricsBody.querySelectorAll(".CRABS_music_lyric_line");
          lineEls.forEach((el, idx) => {
            el.classList.toggle("active", idx === activeIdx);
            el.classList.toggle("past", activeIdx >= 0 && idx < activeIdx);
          });

          if (activeIdx >= 0 && Date.now() >= this.manualScrollUntil) {
            const activeEl = lineEls[activeIdx] as HTMLElement | undefined;
            if (activeEl) {
              const bodyRect = lyricsBody.getBoundingClientRect();
              const lineRect = activeEl.getBoundingClientRect();
              const targetScroll =
                lyricsBody.scrollTop +
                (lineRect.top - bodyRect.top) -
                lyricsBody.clientHeight / 2 +
                lineRect.height / 2;
              const clampedTop = Math.max(0, targetScroll);
              if (typeof lyricsBody.scrollTo === "function") {
                lyricsBody.scrollTo({ top: clampedTop, behavior: "smooth" });
              } else {
                lyricsBody.scrollTop = clampedTop;
              }
            }
          }
        }
      }
    }
  }
}
