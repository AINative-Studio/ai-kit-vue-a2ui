<script setup lang="ts">
/**
 * Demonstrates useComponentState, useAgentAction, and a custom
 * composable (useOrderStatusLabel) built on top of them.
 */
import { useComponentState, useAgentAction } from '@ainative/ai-kit-vue-a2ui'
import { useOrderStatusLabel } from './composables/useOrderStatusLabel'

// useComponentState: reactive [value, path] for one JSON Pointer path.
const [eta] = useComponentState('/order/eta')

// useAgentAction: a bound callback for one action name.
const refresh = useAgentAction('refresh')

// A custom composable layered on useComponentState - this is the
// pattern for building your own domain-specific reactive state on top
// of A2UI's primitives, rather than resolving JSON Pointers by hand in
// every component that needs them.
const statusLabel = useOrderStatusLabel()
</script>

<template>
  <div class="order-status-card">
    <p>{{ statusLabel }}</p>
    <p>ETA: {{ eta }}</p>
    <button @click="refresh()">Refresh (useAgentAction)</button>
  </div>
</template>
