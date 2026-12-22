import type { JSX } from 'preact'
import { useState } from 'preact/hooks'
import { Icon } from './icons.tsx'

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Not allowed here (for example without https): the old way still works.
    const box = document.createElement('textarea')
    box.value = text
    document.body.append(box)
    box.select()
    const isCopied = document.execCommand('copy')
    box.remove()
    return isCopied
  }
}

export function InviteButton({ code }: { code: string }): JSX.Element {
  const [label, setLabel] = useState('Invite friends')
  const url = `${location.origin}/r/${code}`
  async function invite(): Promise<void> {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        return await navigator.share({ title: 'BetterSkribbl', text: 'Draw and guess with me', url })
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }
    setLabel((await copy(url)) ? 'Link copied' : url)
    setTimeout(() => setLabel('Invite friends'), 2500)
  }
  return <button class="invite" onClick={() => void invite()}><Icon name="link" />{label}<code>{code}</code></button>
}
