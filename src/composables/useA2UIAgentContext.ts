import { inject } from 'vue'
import type { UseA2UIAgentResult } from './useA2UIAgent'
import { A2UI_AGENT_KEY } from './injectionKey'

/** Reads the nearest <A2UIAgentProvider>'s connection. Throws outside one. */
export function useA2UIAgentContext(): UseA2UIAgentResult {
  const agent = inject(A2UI_AGENT_KEY)
  if (!agent) {
    throw new Error('This composable must be used within an <A2UIAgentProvider>')
  }
  return agent
}
