import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { ComponentPublicInstance } from 'vue'

const FOCUSABLE_SELECTOR =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

export function useModalFocus(open: () => boolean, close: () => void) {
  const dialog = ref<HTMLElement | null>(null)
  let previouslyFocused: HTMLElement | null = null

  function setDialog(element: Element | ComponentPublicInstance | null): void {
    dialog.value = element instanceof HTMLElement ? element : null
  }

  watch(
    open,
    async (isOpen, wasOpen) => {
      if (isOpen) {
        previouslyFocused =
          document.activeElement instanceof HTMLElement ? document.activeElement : null
        await nextTick()
        dialog.value?.focus()
      } else if (wasOpen) {
        await nextTick()
        if (previouslyFocused?.isConnected) previouslyFocused.focus()
        previouslyFocused = null
      }
    },
    { flush: 'post' },
  )

  onBeforeUnmount(() => {
    if (previouslyFocused?.isConnected) previouslyFocused.focus()
  })

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }

    if (event.key !== 'Tab' || !dialog.value) return

    const focusable = [...dialog.value.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(
      (element) => element.getClientRects().length > 0,
    )
    const first = focusable[0]
    const last = focusable.at(-1)
    if (!first || !last) {
      event.preventDefault()
      dialog.value.focus()
    } else if (
      event.shiftKey &&
      (document.activeElement === first ||
        document.activeElement === dialog.value ||
        !dialog.value.contains(document.activeElement))
    ) {
      event.preventDefault()
      last.focus()
    } else if (
      !event.shiftKey &&
      (document.activeElement === last || !dialog.value.contains(document.activeElement))
    ) {
      event.preventDefault()
      first.focus()
    }
  }

  return { setDialog, handleKeydown }
}
