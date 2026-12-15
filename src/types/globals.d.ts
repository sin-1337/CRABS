// types/globals.d.ts

// Any imports needed for types must be dynamic or placed outside,
// but the symbols themselves MUST be exposed in declare global:
declare global {
  const __NAME__: string;
  const __NICKNAME__: string;
  const __VERSION__: string;
  const __BRANCH__: string;

  var CurrentOnlinePlayers: number;

  type crabs = {
    readonly name: string;
    readonly fullname: string;
    readonly version: string;
    readonly branch: string;
  };

  function addChatMessage(msg: string): void;

  var CRABS_Settings: Record<string, any> & {
    localOnlyMode?: boolean;
  };

  var fbcSettings: any;
  var AFCSettings: any;
  var Liko: any;
  var AFC: any;
  interface CharacterOnlineSharedSettings {
    AFC?: any;
  }

  interface PlayerOnlineSettings {
    AFC?: any;
    ShowNames?: boolean;
  }
  interface Character {
    BCT?: any;
    BCESeen?: any;
    OwnerRules?: string;
    IsOwnerOf?: (target: { MemberNumber: number }) => boolean;
    IsOwnedBy?: (target: { MemberNumber: number }) => boolean;
    IsEyesClosed?: () => boolean;
  }
  interface Window {
    $?: any;
    opera?: string;
    bcx?: any;
    CharacterHasEffect?: (C: Character, effect: string) => boolean;
    CharacterIsEyesClosed?: (C: Character) => boolean;
    ChatRoomMapViewSendPrivateState?: () => void;
    MainCanvas?: HTMLCanvasElement;
    CharacterGetBlindLevel?: (C: Character) => number;
    OnlineProfile?: any;
    OnlineProfileMode?: string;
    OnlineProfileTextDesc?: string;
    OnlineProfileTextOwnersNotes?: string;
    GLDrawClearCache?: () => void;
    DrawCacheImage?: Record<string, any>;
    DrawImageBuilderCache?: Record<string, any>;
  }
  var AFCLoversPrivateRoom: any;
}

export {};
