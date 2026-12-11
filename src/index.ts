/**
 * @ainative/ai-kit-vue-a2ui
 * A2UI renderer for Vue 3 using the Composition API
 */

// Main renderer component
export { default as A2UIRenderer } from './components/A2UIRenderer.vue'
export { default as ComponentMapper } from './components/ComponentMapper.vue'
export { default as A2UIAgentProvider } from './components/A2UIAgentProvider.vue'

// Composables
export { useA2UIAgent } from './composables/useA2UIAgent'
export type { UseA2UIAgentOptions, UseA2UIAgentResult } from './composables/useA2UIAgent'
export { useA2UIAgentContext } from './composables/useA2UIAgentContext'
export { useComponentState } from './composables/useComponentState'
export { useAgentAction } from './composables/useAgentAction'
export { useA2UIConnection } from './composables/useA2UIConnection'
export type { UseA2UIConnectionResult } from './composables/useA2UIConnection'

// Optional Pinia store - does not require pinia to be installed unless
// this export is actually imported and used by the consuming app.
export { useA2UIStore } from './stores/useA2UIStore'

// Version
export const VERSION = '0.1.0-alpha.1'
