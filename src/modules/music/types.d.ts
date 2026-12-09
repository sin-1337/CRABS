/**
 * CRABS Music Module Type Definitions
 *
 * Shared interfaces and data contracts for SongBird and Bondage Club
 * room music metadata, synced LRC lyrics, and chat announcement parsing.
 *
 * @module music/types
 */

/**
 * Source classification for the currently playing room audio track.
 */
export type MusicSourceType = "songbird" | "room";

/**
 * Single line of lyrics, optionally carrying a synchronization timestamp.
 */
export interface LyricLine {
  /** Timestamp in seconds from track start, or null for unsynced plain lyrics. */
  timeSec: number | null;
  /** Visible lyric line text. */
  text: string;
}

/**
 * Parsed lyrics payload with sync capability flag and ordered lines.
 */
export interface ParsedLyrics {
  /** True when the lyrics contain timed LRC entries suitable for live highlighting. */
  synced: boolean;
  /** Ordered lyric lines for rendering. */
  lines: LyricLine[];
}

/**
 * Structured metadata extracted from a SongBird chat announcement.
 */
export interface SongBirdAnnouncement {
  /** Parsed song title. */
  title: string;
  /** Parsed artist name (empty string if omitted). */
  artist: string;
  /** Original combined label inside quotes. */
  rawLabel: string;
  /** Optional SongBird hosted lyrics HTML URL. */
  lyricsUrl: string;
}

/**
 * Metadata extracted from a SongBird `_lyrics.html` document.
 */
export interface SongBirdLyricsDocument {
  /** Track title from `<h1>`. */
  title: string;
  /** Artist parsed from `<p class="meta">`. */
  artist: string;
  /** Album parsed from `<p class="meta">`. */
  album: string;
  /** Raw lyrics text from `<pre>`. */
  lyricsText: string;
}

/**
 * Tags extracted from an ID3v2 header in an MP3 stream.
 */
export interface Id3v2Metadata {
  title?: string;
  artist?: string;
  album?: string;
  trackNumber?: string;
  artworkDataUrl?: string;
  lyricsText?: string;
}

/**
 * Consolidated metadata model for the currently active room music track.
 */
export interface MusicTrackMetadata {
  /** Active audio URL from BC's `ChatRoomData.Custom.MusicURL` or `AudioBackgroundMusic.src`. */
  url: string;
  /** Track title. */
  title: string;
  /** Artist name. */
  artist: string;
  /** Album name. */
  album: string;
  /** Track number (e.g. "3" or "3/12"). */
  trackNumber: string;
  /** Artwork image URL or data URL (empty string uses built-in SVG placeholder). */
  artworkUrl: string;
  /** Optional SongBird hosted lyrics URL. */
  lyricsUrl: string;
  /** Duration in seconds (0 if not yet known). */
  durationSec: number;
  /** Whether this track was identified as coming from SongBird or generic room music. */
  source: MusicSourceType;
  /** Parsed lyrics for the track, or null if none found. */
  lyrics: ParsedLyrics | null;
}
