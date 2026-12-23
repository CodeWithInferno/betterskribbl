import type { Language } from '../../shared/protocol.ts'
import { de, es, fr, it, pt } from './european.ts'
import { en } from './english.ts'
import { hard } from './hard.ts'
import { more } from './more.ts'

const split = (text: string): string[] => [
  ...new Set(text.split(/[,\n]/).map((w) => w.trim()).filter(Boolean)),
]

/** The words a host gets with "Hard only". They are also part of the normal English list. */
export const HARD_WORDS: ReadonlySet<string> = new Set(split(hard))

export const STARTER_WORDS: Record<Language, string[]> = {
  ...(Object.fromEntries(Object.entries(more).map(([id, text]) => [id, split(text)])) as Record<keyof typeof more, string[]>),
  en: split(`${en}\n${hard}`), es: split(es), fr: split(fr), de: split(de), pt: split(pt), it: split(it),
}
