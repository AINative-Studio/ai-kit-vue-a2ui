<script setup lang="ts">
/**
 * A2UIAgentProvider
 * Shares one useA2UIAgent connection across a subtree via provide/inject,
 * so useComponentState/useAgentAction/useA2UIConnection can all read from
 * the same agent without each opening its own WebSocket.
 */
import { provide } from 'vue'
import { useA2UIAgent, type UseA2UIAgentOptions } from '../composables/useA2UIAgent'
import { A2UI_AGENT_KEY } from '../composables/injectionKey'

const props = defineProps<{ agentUrl: string } & UseA2UIAgentOptions>()

const agent = useA2UIAgent(props.agentUrl, { reconnectDelayMs: props.reconnectDelayMs })
provide(A2UI_AGENT_KEY, agent)
</script>

<template>
  <slot />
</template>
