<script setup lang="ts">
import DirectUsageDemo from './DirectUsageDemo.vue'
import ProviderUsageDemo from './ProviderUsageDemo.vue'
</script>

<template>
  <main>
    <h1>A2UI Vue Composables Demo</h1>
    <p>
      Both sections below connect to the same running agent
      (<code>ws://localhost:8769</code>) independently - open two tabs to see each
      maintain its own connection and both receive the agent's periodic status
      updates.
    </p>
    <DirectUsageDemo />
    <ProviderUsageDemo />
  </main>
</template>
