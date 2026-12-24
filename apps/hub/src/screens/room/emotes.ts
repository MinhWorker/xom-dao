import { EmoteId, type RoomState } from '@xomdao/shared/client';
import type { ShownEmote } from '../../net/store.js';

const images = import.meta.glob<string>('../../../../../assets/app/images/emotes/*.webp', {
  eager: true,
  import: 'default',
});

const picture = (name: string) => images[`../../../../../assets/app/images/emotes/${name}.webp`];

const WORDS: Record<EmoteId, string> = {
  hello: 'Chào nha!',
  laugh: 'Ha ha ha!',
  clap: 'Hay quá!',
  shock: 'Trời ơi!',
  cry: 'Hu hu…',
  angry: 'Tức ghê!',
  hurry: 'Nhanh lên!',
  cool: 'Dễ ẹc!',
};

export interface Emote {
  id: EmoteId;
  words: string;
  /** The animated picture, and its first frame. */
  src: string;
  still: string;
}

const emoteOf = (id: EmoteId): Emote => ({
  id,
  words: WORDS[id],
  src: picture(id) ?? '',
  still: picture(`${id}-still`) ?? '',
});

/** Every emote, in the picker's order. */
export const EMOTES: readonly Emote[] = EmoteId.options.map(emoteOf);

export interface EmoteBubble extends Emote {
  key: number;
  name: string;
  avatar: string;
  frame: string;
  mine: boolean;
}

/** What `me` sees of the emotes on screen: only their own while the others' are `hidden`. */
export function emoteBubbles(
  shown: readonly ShownEmote[],
  seats: RoomState['seats'],
  me: string,
  hidden: boolean,
): EmoteBubble[] {
  return shown.flatMap(({ key, playerId, emote }) => {
    const seat = seats.find((s) => s?.id === playerId);
    const mine = playerId === me;
    if (!seat || (hidden && !mine)) return [];
    return [
      {
        ...emoteOf(emote),
        key,
        name: mine ? 'Bạn' : seat.name,
        avatar: seat.avatar ?? '',
        frame: seat.frame ?? '',
        mine,
      },
    ];
  });
}
