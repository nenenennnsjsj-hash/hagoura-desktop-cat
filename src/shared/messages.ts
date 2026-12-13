import type { PetStateName } from './types';
import { pick, type Rng } from './rng';

/**
 * Cute speech-bubble lines per state. Pure module so it is trivially testable
 * and localisable later.
 */
const LINES: Record<PetStateName, readonly string[]> = {
  IDLE: ['...', 'mrrp?', '*stares at you*', 'nya~', '*tail swishes*', 'مrrp؟', '*بيبص عليكي*'],
  WALKING: ['*pat pat pat*', 'on a patrol!', 'exploring~', '*بتنطط*', 'جولة استطلاع!'],
  RUNNING: ['zoomies!!', 'nyooom~', '*thunder paws*', 'طاقة متدفقة!!', 'نيووم~'],
  SITTING: ['*sits politely*', 'comfy.', 'pet me?', '*قاعدة باحترام*', 'دلّعيني؟'],
  SLEEPING: ['zZz...', '*dreaming of treats*', 'so sleepy...', 'ززز...', '*بتحلم بأكل*'],
  PLAYING: ['got it!!', 'play with me~', '*wiggle wiggle*', 'مسكتها!!', 'العب معايا~'],
  GROOMING: ['*lick lick*', 'must be pristine', 'grooming time', '*ليل ليل*', 'وقت التنظيف'],
  FOLLOWING_CURSOR: ['come here~', 'where are you going?', '*follows you*', 'تعالي هنا~', 'رايحة فين؟'],
  BEING_PETTED: ['purrrrr~', 'more, human!', '*happy squint*', 'خرخرة~', 'كمّلي يا بني آدم!'],
  SURPRISED: ['!!!', 'wha—?!', 'eek!', 'إيه!!', 'يااه—?!'],
  JUMPING: ['boing!', 'watch this!', '*leap*', 'بوم!', 'شوفي دي!'],
  STRETCHING: ['*big stretch*', 'aaaah~', 'so limber', '*تتمدد*', 'آااه~'],
  EATING: ['nom nom nom', 'delicious!!', '*munch munch*', 'نهم نهم', 'لذيذ!!'],
  DRINKING: ['*lap lap lap*', 'thirsty~', 'sip sip', '*قرفصة*', 'عطشانة~'],
  SCRATCHING: ['*scratch scratch*', 'this post is MINE', 'shhhhk!', '*خربشة*', 'العمود ده بتاعي!'],
  KNEADING: ['*makin biscuits*', 'so soft~', 'knead knead', '*بتعمل عيش*', 'ناعم~'],
  SNEAKING: ['*stealth mode*', 'shhh...', '*sneaky paws*', '*وضع التخفي*', 'ششش...'],
  POUNCING: ['gotcha!!', '*pounce!*', 'rawr!', 'مسكتك!!', '*قفزة!*'],
  DRAGGED: ['hey!!', 'put me down!', 'wheee?', 'يااه!!', 'نزليني!', 'وين؟'],
  FALLING: ['aaaaah—!', '*flailing*', 'uh oh', 'آااه—!', '*بتحط*', 'أووه'],
  LOVED: ['I love you too~', '❤', '*blush*', 'وأنا كمان بحبك~', '❤', '*بتستحي*'],
  SAD: ['*sniff*...', 'pet me please...', '...', '*شم شم*...', 'دلّعيني من فضلك...'],
  WINDOW_GAZING: ['*watches the rain*', 'cozy~', 'so peaceful', '*بتتفرج على المطر*', 'دافي~'],
};

export function lineFor(state: PetStateName, rng: Rng): string {
  return pick(rng, LINES[state] ?? LINES.IDLE);
}

export function allLines(): Record<PetStateName, readonly string[]> {
  return LINES;
}
