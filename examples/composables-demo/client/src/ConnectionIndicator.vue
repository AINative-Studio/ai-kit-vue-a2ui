<script setup lang="ts">
/**
 * Demonstrates useA2UIConnection - reads only status/error from the
 * shared provider connection, nothing else. A good pattern for a small
 * "connection dot" component used in many places without each one
 * needing the full agent state.
 */
import { useA2UIConnection } from '@ainative/ai-kit-vue-a2ui'

const { status, error } = useA2UIConnection()
</script>

<template>
  <p class="connection-indicator">
    <strong>Connection:</strong> {{ status }}
    <span v-if="error"> ({{ error.message }})</span>
  </p>
</template>
