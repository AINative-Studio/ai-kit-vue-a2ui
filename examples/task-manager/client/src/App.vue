<script setup lang="ts">
/**
 * Task manager example: uses useA2UIStore (Pinia) directly instead of
 * A2UIRenderer/useA2UIAgent, to demonstrate the optional Pinia
 * integration (#6) - the store's state is visible in Pinia DevTools and
 * survives this component unmounting, unlike a component-local ref.
 */
import { onMounted, onUnmounted, computed, toRaw } from 'vue'
import { useA2UIStore, ComponentMapper } from '@ainative/ai-kit-vue-a2ui'

const store = useA2UIStore()

onMounted(() => store.connect('ws://localhost:8768'))
onUnmounted(() => store.disconnect())

const componentsById = computed(() => Object.fromEntries(store.components.map((c) => [c.id, c])))

function handleAction(action: string, context: Record<string, unknown>) {
  store.sendAction(action, context)
}

// useA2UIStore doesn't expose a dedicated two-way-binding setter the way
// A2UIRenderer/useA2UIAgent do, so a consumer wiring ComponentMapper
// directly to the store writes the path itself via $patch. toRaw() is
// required before structuredClone(): Pinia's state is a reactive Proxy,
// which structuredClone cannot clone directly (DataCloneError).
function handleDataChange(path: string, value: unknown) {
  store.$patch((state) => {
    const next = structuredClone(toRaw(state.dataModel))
    const segments = path.split('/').filter(Boolean)
    let cursor: any = next
    for (let i = 0; i < segments.length - 1; i++) {
      cursor = cursor[segments[i]] ??= {}
    }
    cursor[segments[segments.length - 1]] = value
    state.dataModel = next
  })
}
</script>

<template>
  <div v-if="store.status === 'connecting'" role="status">Connecting to agent...</div>
  <div v-else-if="store.status === 'error'" role="alert">Error: {{ store.error?.message }}</div>
  <div v-else class="task-manager" role="main">
    <ComponentMapper
      v-for="component in store.rootComponents"
      :key="component.id"
      :component="component"
      :components-by-id="componentsById"
      :data-model="store.dataModel"
      @action="handleAction"
      @data-change="handleDataChange"
    />
  </div>
</template>
