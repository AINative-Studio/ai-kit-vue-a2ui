/**
 * useOrderStatusLabel - a CUSTOM composable extending the library's
 * composables (#9's "custom composables extending A2UI").
 *
 * Wraps useComponentState('/order/status') with presentation logic
 * (title-casing, an emoji per status) that doesn't belong in the
 * library itself - this is the pattern for building your own
 * domain-specific composables on top of A2UI's reactive primitives.
 */
import { computed, type ComputedRef } from 'vue'
import { useComponentState } from '@ainative/ai-kit-vue-a2ui'

const STATUS_EMOJI: Record<string, string> = {
  preparing: '👨‍🍳',
  'out for delivery': '🚚',
  delivered: '✅',
}

export function useOrderStatusLabel(): ComputedRef<string> {
  const [status] = useComponentState('/order/status')

  return computed(() => {
    const raw = String(status.value ?? '')
    const emoji = STATUS_EMOJI[raw] ?? ''
    const titleCased = raw.replace(/\b\w/g, (c) => c.toUpperCase())
    return emoji ? `${emoji} ${titleCased}` : titleCased
  })
}
