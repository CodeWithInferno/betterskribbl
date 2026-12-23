import type { Language } from '../../shared/protocol.ts'
import { de, es, fr, it, pt } from './european.ts'
import { en } from './english.ts'
import { hard } from './hard.ts'
import { more } from './more.ts'

const split = (text: string): string[] => [
  ...new Set(text.split(/[,\n]/).map((w) => w.trim()).filter(Boolean)),
]

/** The words of the "Hard" level. */
export const HARD_WORDS: ReadonlySet<string> = new Set(split(hard))
/** Those that nobody should meet by accident. The database has all words in one list. */
const ONLY_HARD = new Set(split(hard).filter((word) => !split(en).includes(word)))

/** What a normal game draws from: things most people can picture. */
export const everydayWords = (words: readonly string[]): string[] => words.filter((word) => !ONLY_HARD.has(word))

export const STARTER_WORDS: Record<Language, string[]> = {
  ...(Object.fromEntries(Object.entries(more).map(([id, text]) => [id, split(text)])) as Record<keyof typeof more, string[]>),
  en: split(`${en}\n${hard}`), es: split(es), fr: split(fr), de: split(de), pt: split(pt), it: split(it),
}
