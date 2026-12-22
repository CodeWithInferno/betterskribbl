import { preferences } from './storage.ts'

/** English only, and only whole words, so "Scunthorpe" and "classic" stay readable. Everyone can switch it off. */
const STEMS = [
  'fuck', 'motherfuck', 'shit', 'bullshit', 'bitch', 'cunt', 'dick', 'dickhead', 'cock', 'cocksuck', 'pussy',
  'penis', 'vagina', 'asshole', 'arsehole', 'bastard', 'slut', 'whore', 'wank', 'twat', 'boob', 'tit', 'dildo',
  'porn', 'rape', 'rapist', 'nigger', 'nigga', 'fag', 'faggot', 'retard', 'tranny', 'kike', 'chink', 'spic', 'paki',
]
const LOOKALIKES: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' }
const SWEAR = new RegExp(`^(?:${STEMS.join('|')})(?:s|es|ed|er|ers|ing|in|y|face|head)?$`)

/** "fuck" becomes "f***". */
function mask(text: string): string {
  return text.replace(/[\p{L}\p{N}@$!]+/gu, (word) => {
    const plain = word.toLowerCase().replace(/!+$/, '').replace(/[013457@$!]/g, (c) => LOOKALIKES[c]!)
    // "fuuuuck" is "fuck".
    const isSwear = SWEAR.test(plain) || SWEAR.test(plain.replace(/(.)\1{2,}/g, '$1'))
    return isSwear ? word[0] + '*'.repeat(word.length - 1) : word
  })
}

/** What players typed, the way this player wants to see it. */
export function shown(text: string): string {
  return preferences.value.hideSwears ? mask(text) : text
}
