import type { PetStateName } from './types';
import { pick, type Rng } from './rng';

/**
 * Cute speech-bubble lines per state. Pure module so it is trivially testable
 * and localisable later.
 */
const LINES: Record<PetStateName, readonly string[]> = {
  IDLE: ['...', 'mrrp?', '*stares at you*', 'nya~', '*tail swishes*'],
  WALKING: ['*pat pat pat*', 'on a patrol!', 'exploring~'],
  RUNNING: ['zoomies!!', 'nyooom~', '*thunder paws*'],
  SITTING: ['*sits politely*', 'comfy.', 'pet me?'],
  SLEEPING: ['zZz...', '*dreaming of treats*', 'so sleepy...'],
  PLAYING: ['got it!!', 'play with me~', '*wiggle wiggle*'],
  GROOMING: ['*lick lick*', 'must be pristine', 'grooming time'],
  FOLLOWING_CURSOR: ['come here~', 'where are you going?', '*follows you*'],
  BEING_PETTED: ['purrrrr~', 'more, human!', '*happy squint*'],
  SURPRISED: ['!!!', 'wha—?!', 'eek!'],
  JUMPING: ['boing!', 'watch this!', '*leap*'],
  STRETCHING: ['*big stretch*', 'aaaah~', 'so limber'],
  EATING: ['nom nom nom', 'delicious!!', '*munch munch*'],
  DRINKING: ['*lap lap lap*', 'thirsty~', 'sip sip'],
  SCRATCHING: ['*scratch scratch*', 'this post is MINE', 'shhhhk!'],
  KNEADING: ['*makin biscuits*', 'so soft~', 'knead knead'],
  SNEAKING: ['*stealth mode*', 'shhh...', '*sneaky paws*'],
  POUNCING: ['gotcha!!', '*pounce!*', 'rawr!'],
  DRAGGED: ['hey!!', 'put me down!', 'wheee?'],
  FALLING: ['aaaaah—!', '*flailing*', 'uh oh'],
  LOVED: ['I love you too~', '❤', '*blush*'],
  SAD: ['*sniff*...', 'pet me please...', '...'],
  WINDOW_GAZING: ['*watches the rain*', 'cozy~', 'so peaceful'],
};

export function lineFor(state: PetStateName, rng: Rng): string {
  return pick(rng, LINES[state] ?? LINES.IDLE);
}

export function allLines(): Record<PetStateName, readonly string[]> {
  return LINES;
}
