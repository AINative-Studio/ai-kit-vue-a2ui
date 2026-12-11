import type { InjectionKey } from 'vue'
import type { UseA2UIAgentResult } from './useA2UIAgent'

export const A2UI_AGENT_KEY: InjectionKey<UseA2UIAgentResult> = Symbol('A2UIAgent')
