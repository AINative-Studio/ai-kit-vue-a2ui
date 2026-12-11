/**
 * useComponentState
 * Reactive access to one JSON Pointer path in the shared agent's data
 * model - updates when an updateDataModel message changes that path.
 */
import { computed, type ComputedRef } from 'vue'
import { JSONPointer } from '@ainative/ai-kit-a2ui-core/json-pointer'
import { useA2UIAgentContext } from './useA2UIAgentContext'

/**
 * Returns a computed ref for the given JSON Pointer path into the current
 * data model, and the path itself. The value is `undefined` if the path
 * doesn't resolve. Must be used within an `<A2UIAgentProvider>`.
 */
export function useComponentState(path: string): [ComputedRef<unknown>, string] {
  const { dataModel } = useA2UIAgentContext()
  const value = computed(() => JSONPointer.resolve(dataModel.value, path))
  return [value, path]
}
