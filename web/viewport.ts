/**
 * Keeps the page exactly as tall as what is visible above a phone's keyboard, so the drawing, the
 * blanks and the guess box are on screen together while typing.
 */
export function followViewport(): void {
  const view = window.visualViewport
  if (!view) return
  const root = document.documentElement
  let tallest = 0
  let width = 0
  const update = (): void => {
    if (view.scale > 1.05) return
    if (view.width !== width) {
      width = view.width
      tallest = 0
    }
    tallest = Math.max(tallest, view.height)
    root.style.setProperty('--app-height', `${view.height}px`)
    root.style.setProperty('--app-top', `${view.offsetTop}px`)
    const isTyping = document.activeElement?.id === 'guess' && matchMedia('(pointer: coarse)').matches
    root.classList.toggle('keyboard', isTyping && view.height < tallest - 120)
  }
  view.addEventListener('resize', update)
  view.addEventListener('scroll', update)
  document.addEventListener('focusin', update)
  document.addEventListener('focusout', update)
  update()
}
