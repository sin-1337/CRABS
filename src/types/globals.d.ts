// types/global.d.ts
/// <reference path="./bondageclub.d.ts" />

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

  var CRABS_Settings: {
    localOnlyMode: boolean;
  };

  var fbcSettings: any;
  var AFCSettings: any;
  var Liko: any;
  var AFC: any;
  interface CharacterOnlineSharedSettings {
    AFC: any;
  }

  interface PlayerOnlineSettings {
    AFC: any;
  }
  var AFCLoversPrivateRoom: any;
}

export {};
