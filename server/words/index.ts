import type { Language } from '../../shared/protocol.ts'
import { de, es, fr, it, pt } from './european.ts'
import { en } from './english.ts'
import { more } from './more.ts'

const split = (text: string): string[] => [
  ...new Set(text.split(/[,\n]/).map((w) => w.trim()).filter(Boolean)),
]

export const STARTER_WORDS: Record<Language, string[]> = {
  ...(Object.fromEntries(Object.entries(more).map(([id, text]) => [id, split(text)])) as Record<keyof typeof more, string[]>),
  en: split(en), es: split(es), fr: split(fr), de: split(de), pt: split(pt), it: split(it),
}
