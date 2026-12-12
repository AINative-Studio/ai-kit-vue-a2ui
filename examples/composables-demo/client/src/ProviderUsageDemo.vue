<script setup lang="ts">
/**
 * Pattern 2: A2UIAgentProvider + the consumer composables.
 *
 * Use this when multiple descendant components need the same agent
 * connection - each calls useComponentState/useAgentAction/
 * useA2UIConnection independently, without opening its own socket.
 */
import { A2UIAgentProvider } from '@ainative/ai-kit-vue-a2ui'
import ConnectionIndicator from './ConnectionIndicator.vue'
import OrderStatusCard from './OrderStatusCard.vue'
</script>

<template>
  <section class="demo-section">
    <h2>Pattern 2: A2UIAgentProvider (shared connection)</h2>
    <p>
      One <code>&lt;A2UIAgentProvider&gt;</code>, two child components each reading the same
      connection via composables - only one WebSocket is opened.
    </p>

    <A2UIAgentProvider agent-url="ws://localhost:8769">
      <ConnectionIndicator />
      <OrderStatusCard />
    </A2UIAgentProvider>
  </section>
</template>
