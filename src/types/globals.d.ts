// types/global.d.ts
/// <reference path="./bondageclub.d.ts" />

// Any imports needed for types must be dynamic or placed outside,
// but the symbols themselves MUST be exposed in declare global:
declare global {
  const __NAME__: string;
  const __NICKNAME__: string;
  const __VERSION__: string;
  const __BRANCH__: string;

  var ChatRoomCharacter: Character[];
  var ChatRoomData: ChatRoom | null;
  var Commands: Array<any>;
  var CurrentOnlinePlayers: number;
  var CurrentScreen: string;
  var Player: PlayerCharacter;

  var data: {
    Content: string;
    Type: string;
    Dictionary: {};
    Target: number;
    Sender: number;
  };

  // Window extensions
  interface Window {
    CommandSet(payload: string): void;
    ChatRoomExit(): void;
  }

  type crabs = {
    readonly name: string;
    readonly fullname: string;
    readonly version: string;
    readonly branch: string;
  };

  type QueueDataPayload = {
    AllowedInteractions: typeof Player.AllowedInteractions;
  };

  const ServerAccountUpdate: {
    QueueData(data: QueueDataPayload): void;
  };

  function addChatMessage(msg: string): void;
  function ChatRoomExit(): void;
  function ChatRoomSendLocalChatRoomSendLocal(
    Content: string,
    Timeout?: number,
  ): void;
}

export {};
