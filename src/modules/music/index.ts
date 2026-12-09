/**
 * CRABS Music Module Entry Point
 *
 * Exports the MusicPlayer module and metadata parsing utilities.
 *
 * @module music
 */

export { MusicPlayer } from "./music";
export {
  parseSongBirdAnnouncement,
  deriveSongBirdLyricsUrl,
  parseSongBirdLyricsHtml,
  parseLrcText,
  findActiveLyricIndex,
  parseId3v2Tags,
  parseMetadataFromUrl,
  formatDuration,
} from "./metadata";
export type {
  MusicSourceType,
  LyricLine,
  ParsedLyrics,
  SongBirdAnnouncement,
  SongBirdLyricsDocument,
  Id3v2Metadata,
  MusicTrackMetadata,
} from "./types";
