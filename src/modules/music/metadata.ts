/**
 * CRABS Music Metadata & Lyrics Parsing Utilities
 *
 * Pure, dependency-free parsers for:
 * - SongBird chat announcements (`♫ SongBird: Now playing "..."`)
 * - SongBird hosted `_lyrics.html` documents
 * - Synchronized LRC (`[mm:ss.xx]`) and plain-text lyrics
 * - Embedded ID3v2.3 / ID3v2.4 tags (title, artist, album, track #, APIC cover art, USLT lyrics)
 * - Fallback metadata extraction from audio URLs
 *
 * @module music/metadata
 */

import type {
  Id3v2Metadata,
  LyricLine,
  ParsedLyrics,
  SongBirdAnnouncement,
  SongBirdLyricsDocument,
} from "./types";

/** Pattern matching SongBird public emote and local chat announcements. */
const SONGBIRD_ANNOUNCE_RE =
  /♫\s*SongBird:\s*Now playing\s+"([^"]+)"(?:\s*[—–-]\s*Lyrics:\s*(https?:\/\/\S+))?/i;

/** Pattern matching SongBird's R2 buffer path convention (`/sb/<hash>.mp3|mp4`). */
const SONGBIRD_R2_PATH_RE = /(\/sb\/[a-zA-Z0-9_-]+)\.(mp3|mp4)(\?.*)?$/i;

/** Pattern matching LRC timestamp tags (`[mm:ss]` or `[mm:ss.xx]` or `[mm:ss.xxx]`). */
const LRC_TAG_RE = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;

/**
 * Decodes basic HTML entities found in SongBird's generated `_lyrics.html` files.
 *
 * @param {string} raw - HTML-escaped string.
 * @returns {string} Decoded plain text.
 */
function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

/**
 * Splits a combined `"Artist - Title"` label into separate artist and title fields.
 *
 * @param {string} label - Combined track label.
 * @returns {{ artist: string; title: string }} Parsed artist and title.
 */
function splitArtistTitle(label: string): { artist: string; title: string } {
  const trimmed = label.trim();
  const sepIdx = trimmed.indexOf(" - ");
  if (sepIdx > 0) {
    return {
      artist: trimmed.slice(0, sepIdx).trim(),
      title: trimmed.slice(sepIdx + 3).trim() || trimmed,
    };
  }
  return { artist: "", title: trimmed };
}

/**
 * Parses a SongBird chat announcement string (public emote or local message text).
 *
 * @param {string} rawText - Plain text content of the chat message.
 * @param {string} [fallbackLyricsUrl=""] - Optional href extracted from an anchor tag in local announcements.
 * @returns {SongBirdAnnouncement | null} Parsed announcement or null if not a SongBird message.
 */
export function parseSongBirdAnnouncement(
  rawText: string,
  fallbackLyricsUrl: string = "",
): SongBirdAnnouncement | null {
  if (!rawText) return null;
  const match = SONGBIRD_ANNOUNCE_RE.exec(rawText);
  if (!match) return null;

  const rawLabel = match[1].trim();
  const { artist, title } = splitArtistTitle(rawLabel);
  const lyricsUrl = (match[2] || fallbackLyricsUrl || "").trim();

  return { title, artist, rawLabel, lyricsUrl };
}

/**
 * Derives the SongBird hosted `_lyrics.html` URL from a SongBird R2 audio URL.
 * Returns an empty string if the URL does not follow SongBird's `/sb/<hash>.(mp3|mp4)` convention.
 *
 * @param {string} musicUrl - Audio URL from `ChatRoomData.Custom.MusicURL`.
 * @returns {string} Derived lyrics HTML URL or empty string.
 */
export function deriveSongBirdLyricsUrl(musicUrl: string): string {
  if (!musicUrl || !SONGBIRD_R2_PATH_RE.test(musicUrl)) return "";
  return musicUrl.replace(SONGBIRD_R2_PATH_RE, "$1_lyrics.html");
}

/**
 * Parses a SongBird `_lyrics.html` page into structured track metadata and raw lyrics text.
 *
 * @param {string} html - Raw HTML string returned by SongBird's lyrics page.
 * @returns {SongBirdLyricsDocument | null} Extracted fields or null if no `<pre>` lyrics block is present.
 */
export function parseSongBirdLyricsHtml(
  html: string,
): SongBirdLyricsDocument | null {
  if (!html) return null;

  const preMatch = /<pre[^>]*>([\s\S]*?)<\/pre>/i.exec(html);
  if (!preMatch) return null;

  const h1Match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const metaMatch = /<p[^>]*class=["'][^"']*meta[^"']*["'][^>]*>([\s\S]*?)<\/p>/i.exec(
    html,
  );

  const title = h1Match ? decodeHtmlEntities(h1Match[1].trim()) : "";
  const metaRaw = metaMatch ? decodeHtmlEntities(metaMatch[1].trim()) : "";
  const metaParts = metaRaw
    .split(/\s*[·•]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);

  return {
    title,
    artist: metaParts[0] || "",
    album: metaParts[1] || "",
    lyricsText: decodeHtmlEntities(preMatch[1]).trim(),
  };
}

/**
 * Parses raw lyrics text into either synchronized LRC lines or plain text lines.
 * Supports multiple `[mm:ss.xx]` timestamps on a single line (chorus reuse).
 *
 * @param {string} raw - Raw lyrics or LRC text.
 * @returns {ParsedLyrics} Structured lyrics payload.
 */
export function parseLrcText(raw: string): ParsedLyrics {
  const text = String(raw || "").trim();
  if (!text) return { synced: false, lines: [] };

  const rawLines = text.split(/\r?\n/);
  const timed: LyricLine[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    LRC_TAG_RE.lastIndex = 0;
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    while ((match = LRC_TAG_RE.exec(trimmed)) !== null) {
      const min = parseInt(match[1], 10);
      const sec = parseInt(match[2], 10);
      const frac = match[3]
        ? parseInt(match[3].padEnd(3, "0").slice(0, 3), 10) / 1000
        : 0;
      timestamps.push(min * 60 + sec + frac);
    }

    if (timestamps.length > 0) {
      LRC_TAG_RE.lastIndex = 0;
      const content = trimmed.replace(LRC_TAG_RE, "").trim();
      if (content) {
        for (const timeSec of timestamps) {
          timed.push({ timeSec, text: content });
        }
      }
    }
  }

  if (timed.length >= 2) {
    timed.sort((a, b) => (a.timeSec ?? 0) - (b.timeSec ?? 0));
    return { synced: true, lines: timed };
  }

  return {
    synced: false,
    lines: rawLines.map((line) => ({ timeSec: null, text: line })),
  };
}

/**
 * Finds the index of the active lyric line for a given playback timestamp.
 *
 * @param {LyricLine[]} lines - Sorted synchronized lyric lines.
 * @param {number} currentTimeSec - Current audio playback time in seconds.
 * @returns {number} Active line index, or -1 if playback is before the first timestamp.
 */
export function findActiveLyricIndex(
  lines: LyricLine[],
  currentTimeSec: number,
): number {
  if (!lines.length || !Number.isFinite(currentTimeSec)) return -1;

  let activeIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].timeSec;
    if (t !== null && currentTimeSec >= t) {
      activeIdx = i;
    } else if (t !== null && t > currentTimeSec) {
      break;
    }
  }
  return activeIdx;
}

/**
 * Decodes an ID3v2 text buffer according to its encoding byte (0: ISO-8859-1, 1: UTF-16 BOM, 2: UTF-16BE, 3: UTF-8).
 *
 * @param {Uint8Array} bytes - Raw frame payload bytes (after the encoding byte).
 * @param {number} encoding - ID3v2 text encoding indicator.
 * @returns {string} Decoded text trimmed of null terminators.
 */
function decodeId3Text(bytes: Uint8Array, encoding: number): string {
  try {
    if (encoding === 3) {
      return new TextDecoder("utf-8").decode(bytes).replace(/\0+$/g, "").trim();
    }
    if (encoding === 1) {
      if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        return new TextDecoder("utf-16be")
          .decode(bytes.subarray(2))
          .replace(/\0+$/g, "")
          .trim();
      }
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return new TextDecoder("utf-16le")
          .decode(bytes.subarray(2))
          .replace(/\0+$/g, "")
          .trim();
      }
      return new TextDecoder("utf-16le")
        .decode(bytes)
        .replace(/\0+$/g, "")
        .trim();
    }
    if (encoding === 2) {
      return new TextDecoder("utf-16be")
        .decode(bytes)
        .replace(/\0+$/g, "")
        .trim();
    }
    return new TextDecoder("iso-8859-1")
      .decode(bytes)
      .replace(/\0+$/g, "")
      .trim();
  } catch {
    return "";
  }
}

/**
 * Converts a byte slice into a base64 string without overflowing the call stack on large cover images.
 *
 * @param {Uint8Array} bytes - Binary image payload.
 * @returns {string} Base64-encoded string.
 */
function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Finds the index of a null terminator in an ID3v2 frame field respecting 1-byte vs 2-byte encodings.
 *
 * @param {Uint8Array} data - Byte array to scan.
 * @param {number} start - Offset to begin scanning.
 * @param {number} encoding - ID3v2 text encoding indicator.
 * @returns {{ end: number; next: number }} End offset of the string and start offset of the following field.
 */
function findNullTerminator(
  data: Uint8Array,
  start: number,
  encoding: number,
): { end: number; next: number } {
  const isUtf16 = encoding === 1 || encoding === 2;
  if (isUtf16) {
    for (let i = start; i + 1 < data.length; i += 2) {
      if (data[i] === 0 && data[i + 1] === 0) {
        return { end: i, next: i + 2 };
      }
    }
    return { end: data.length, next: data.length };
  }
  for (let i = start; i < data.length; i++) {
    if (data[i] === 0) {
      return { end: i, next: i + 1 };
    }
  }
  return { end: data.length, next: data.length };
}

/**
 * Parses ID3v2.3 / ID3v2.4 metadata tags (TIT2, TPE1, TALB, TRCK, USLT, APIC)
 * from an ArrayBuffer containing the start of an MP3 file.
 *
 * @param {ArrayBuffer} buffer - Raw audio header bytes.
 * @returns {Id3v2Metadata | null} Extracted metadata, or null if no ID3v2 header is present.
 */
export function parseId3v2Tags(buffer: ArrayBuffer): Id3v2Metadata | null {
  const bytes = new Uint8Array(buffer);
  if (
    bytes.length < 10 ||
    bytes[0] !== 0x49 || // 'I'
    bytes[1] !== 0x44 || // 'D'
    bytes[2] !== 0x33 // '3'
  ) {
    return null;
  }

  const majorVersion = bytes[3];
  if (majorVersion < 3 || majorVersion > 4) return null;

  const flags = bytes[5];
  const tagSize =
    ((bytes[6] & 0x7f) << 21) |
    ((bytes[7] & 0x7f) << 14) |
    ((bytes[8] & 0x7f) << 7) |
    (bytes[9] & 0x7f);

  const tagEnd = Math.min(10 + tagSize, bytes.length);
  let offset = 10;

  // Skip optional extended header
  if ((flags & 0x40) !== 0 && offset + 4 <= tagEnd) {
    const extSize =
      majorVersion === 4
        ? ((bytes[offset] & 0x7f) << 21) |
          ((bytes[offset + 1] & 0x7f) << 14) |
          ((bytes[offset + 2] & 0x7f) << 7) |
          (bytes[offset + 3] & 0x7f)
        : (bytes[offset] << 24) |
          (bytes[offset + 1] << 16) |
          (bytes[offset + 2] << 8) |
          bytes[offset + 3];
    offset += majorVersion === 4 ? extSize : extSize + 4;
  }

  const result: Id3v2Metadata = {};

  while (offset + 10 <= tagEnd) {
    if (bytes[offset] === 0) break;

    const frameId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3],
    );

    const frameSize =
      majorVersion === 4
        ? ((bytes[offset + 4] & 0x7f) << 21) |
          ((bytes[offset + 5] & 0x7f) << 14) |
          ((bytes[offset + 6] & 0x7f) << 7) |
          (bytes[offset + 7] & 0x7f)
        : ((bytes[offset + 4] << 24) >>> 0) |
          (bytes[offset + 5] << 16) |
          (bytes[offset + 6] << 8) |
          bytes[offset + 7];

    offset += 10;
    if (frameSize <= 0 || offset + frameSize > tagEnd) break;

    const frameData = bytes.subarray(offset, offset + frameSize);
    offset += frameSize;

    if (frameData.length < 2) continue;
    const encoding = frameData[0];

    if (frameId === "TIT2") {
      result.title = decodeId3Text(frameData.subarray(1), encoding);
    } else if (frameId === "TPE1") {
      result.artist = decodeId3Text(frameData.subarray(1), encoding);
    } else if (frameId === "TALB") {
      result.album = decodeId3Text(frameData.subarray(1), encoding);
    } else if (frameId === "TRCK") {
      result.trackNumber = decodeId3Text(frameData.subarray(1), encoding);
    } else if (frameId === "USLT" && frameData.length > 4) {
      // Encoding (1) + Language (3) + Content descriptor (null-terminated) + Lyrics text
      const { next } = findNullTerminator(frameData, 4, encoding);
      if (next < frameData.length) {
        const lyrics = decodeId3Text(frameData.subarray(next), encoding);
        if (lyrics) result.lyricsText = lyrics;
      }
    } else if (frameId === "APIC" && !result.artworkDataUrl) {
      // Encoding (1) + MIME type (Latin-1 null-terminated) + Picture type (1) + Description (null-terminated) + Image bytes
      const mimeTerm = findNullTerminator(frameData, 1, 0);
      const mime =
        decodeId3Text(frameData.subarray(1, mimeTerm.end), 0) || "image/jpeg";
      const picTypeIdx = mimeTerm.next;
      if (picTypeIdx + 1 < frameData.length) {
        const descTerm = findNullTerminator(
          frameData,
          picTypeIdx + 1,
          encoding,
        );
        if (descTerm.next < frameData.length) {
          const imgBytes = frameData.subarray(descTerm.next);
          if (imgBytes.length > 0 && imgBytes.length <= 2 * 1024 * 1024) {
            result.artworkDataUrl = `data:${mime};base64,${bytesToBase64(imgBytes)}`;
          }
        }
      }
    }
  }

  return Object.keys(result).length > 0 ? result : null;
}

/**
 * Extracts fallback title/artist metadata from an audio URL filename when no
 * ID3v2 or SongBird metadata is available.
 *
 * @param {string} musicUrl - Audio URL.
 * @returns {{ title: string; artist: string }} Best-effort title and artist.
 */
export function parseMetadataFromUrl(musicUrl: string): {
  title: string;
  artist: string;
} {
  try {
    const parsed = new URL(musicUrl);
    const segments = parsed.pathname.split("/").filter(Boolean);
    const last = segments[segments.length - 1] || "";
    const decoded = decodeURIComponent(last)
      .replace(/\.(mp3|mp4|ogg|wav|flac)$/i, "")
      .replace(/_/g, " ")
      .trim();

    if (!decoded) return { title: parsed.hostname, artist: "" };
    return splitArtistTitle(decoded);
  } catch {
    return { title: musicUrl || "", artist: "" };
  }
}

/**
 * Formats a duration in seconds as `m:ss`, or `--:--` if invalid/unknown.
 *
 * @param {number} seconds - Duration or timestamp in seconds.
 * @returns {string} Formatted clock string.
 */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
