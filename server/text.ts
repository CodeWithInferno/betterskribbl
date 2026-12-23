/** Cleaning what people type, and deciding whether a guess is right. */

/** The first `length` characters, without half an emoji at the end. */
export function cut(text: string, length: number): string {
  return text.slice(0, length).replace(/[\ud800-\udbff]$/, '').toWellFormed()
}

/** Drops control, direction-changing and invisible characters, and halves of broken emoji (Postgres refuses some). */
export function clean(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return ''
  const text = value
    .slice(0, maxLength * 4)
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\u00ad\u115f\u1160\u180e\u2800\u3164\ufeff\uffa0]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  // Joiners hold emoji and Indian scripts together, but alone they are nothing to look at.
  return /[^\s\u200c\u200d\ufe00-\ufe0f]/.test(text) ? cut(text, maxLength) : ''
}

/** "Crème-brûlée " and "creme brulee" are the same guess. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Katakana and hiragana spell the same word.
    .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/ß/g, 'ss')
    .replace(/ı/g, 'i')
    .replace(/['’]/g, '')
    .replace(/[.!?]/g, ' ')
    .replace(/[\s\-_]+/g, ' ')
    .trim()
}

/** One wrong, missing, extra or swapped letter. Words under 3 letters are never "close". */
export function isClose(guess: string, word: string): boolean {
  if (word.length < 3 || guess === word || Math.abs(guess.length - word.length) > 1) return false
  let start = 0
  while (start < guess.length && guess[start] === word[start]) start++
  let g = guess.length
  let w = word.length
  while (g > start && w > start && guess[g - 1] === word[w - 1]) {
    g--
    w--
  }
  const left = g - start
  const right = w - start
  if (left <= 1 && right <= 1) return true
  return left === 2 && right === 2 && guess[start] === word[start + 1] && guess[start + 1] === word[start]
}

/** "cherry, (tree)" is "cherry tree". */
export function withoutSymbols(text: string): string {
  return text.replace(/[^\p{L}\p{N}\p{M}ー]+/gu, ' ').trim()
}

/**
 * "is it a cat" is as right as "cat". A long line that happens to contain the word is a leak: it is
 * neither a guess (it could be a whole dictionary) nor something the others may read.
 */
export function matchGuess(guess: string, word: string): 'right' | 'leak' | 'close' | 'wrong' {
  const joined = (text: string): string => text.replaceAll(' ', '')
  if (joined(guess) === joined(word)) return 'right'
  // Words like "C++" are their symbols: without them every "c" would be right.
  const plain = withoutSymbols(word)
  if (plain === word || joined(plain).length > 2) {
    guess = withoutSymbols(guess)
    word = plain
    if (joined(guess) === joined(word)) return 'right'
  }
  if (` ${guess} `.includes(` ${word} `)) {
    return guess.split(' ').length - word.split(' ').length <= 3 ? 'right' : 'leak'
  }
  return isClose(joined(guess), joined(word)) ? 'close' : 'wrong'
}

export function isLetter(char: string): boolean {
  return /[\p{L}\p{N}\p{M}ー]/u.test(char)
}
