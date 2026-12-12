<script setup lang="ts">
/**
 * Pattern 1: useA2UIAgent called directly, no provider.
 *
 * Use this when a single component owns one agent connection outright -
 * no need to share it with descendants via provide/inject.
 */
import { useA2UIAgent } from '@ainative/ai-kit-vue-a2ui'

const { status, error, dataModel, sendAction } = useA2UIAgent('ws://localhost:8769')
</script>

<template>
  <section class="demo-section">
    <h2>Pattern 1: useA2UIAgent (direct)</h2>
    <p>
      <code>const { status, dataModel, sendAction } = useA2UIAgent(url)</code> - everything is a
      plain reactive ref, read directly in the template.
    </p>

    <p v-if="status === 'connecting'">Connecting...</p>
    <p v-else-if="status === 'error'">Error: {{ error?.message }}</p>
    <template v-else>
      <p>Status: {{ (dataModel as any).order?.status }}</p>
      <p>ETA: {{ (dataModel as any).order?.eta }}</p>
      <button @click="sendAction('refresh')">Refresh (direct sendAction)</button>
    </template>
  </section>
</template>
