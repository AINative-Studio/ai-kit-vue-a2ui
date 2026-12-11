<script setup lang="ts">
/**
 * A2UIRenderer
 * Main renderer for A2UI protocol in Vue 3
 *
 * @example
 * ```vue
 * <A2UIRenderer
 *   agent-url="wss://agent.example.com"
 *   @action="(action, context) => console.log(action, context)"
 * />
 * ```
 */
import { ref, computed, onMounted, onUnmounted, watch, toRaw } from 'vue'
import type { A2UIComponent, A2UIMessage } from '@ainative/ai-kit-a2ui-core/types'
import { A2UITransport } from '@ainative/ai-kit-a2ui-core/transport'
import { JSONPointer } from '@ainative/ai-kit-a2ui-core/json-pointer'
import ComponentMapper from './ComponentMapper.vue'

type RenderState = 'disconnected' | 'connecting' | 'connected' | 'error'

const props = withDefaults(
  defineProps<{
    agentUrl: string
    initialComponents?: A2UIComponent[]
    initialDataModel?: Record<string, unknown>
  }>(),
  {
    initialComponents: () => [],
    initialDataModel: () => ({}),
  }
)

const emit = defineEmits<{
  action: [action: string, context: Record<string, unknown>]
}>()

const state = ref<RenderState>('connecting')
const surfaceId = ref<string | null>(null)
const components = ref<A2UIComponent[]>(props.initialComponents)
const dataModel = ref<Record<string, unknown>>(props.initialDataModel)
const error = ref<Error | null>(null)
let transport: A2UITransport | null = null

function connect(url: string) {
  const t = new A2UITransport(url)

  t.on<RenderState>('statusChange', (status) => {
    state.value = status
  })

  t.on('error', (err: Error) => {
    error.value = err
    state.value = 'error'
  })

  t.on('createSurface', (message: A2UIMessage) => {
    if (message.type === 'createSurface') {
      surfaceId.value = message.surfaceId
      components.value = message.components
      dataModel.value = message.dataModel || {}
    }
  })

  t.on('updateComponents', (message: A2UIMessage) => {
    if (message.type === 'updateComponents') {
      const updated = [...components.value]
      message.updates.forEach((update) => {
        const index = updated.findIndex((c) => c.id === update.id)
        if (update.operation === 'add' && update.component) {
          updated.push(update.component)
        } else if (update.operation === 'update' && update.component && index >= 0) {
          updated[index] = update.component
        } else if (update.operation === 'remove' && index >= 0) {
          updated.splice(index, 1)
        }
      })
      components.value = updated
    }
  })

  // JSONPointer.set/remove mutate their target, and mutating dataModel.value
  // in place would not trigger reactivity - clone first, same as the React
  // renderer's updateDataModel handler. toRaw() unwraps Vue's reactive
  // Proxy first: structuredClone can't clone a Proxy directly.
  t.on('updateDataModel', (message: A2UIMessage) => {
    if (message.type === 'updateDataModel') {
      const next = structuredClone(toRaw(dataModel.value))
      for (const update of message.updates) {
        if (update.operation === 'remove') {
          JSONPointer.remove(next, update.path)
        } else {
          JSONPointer.set(next, update.path, update.value)
        }
      }
      dataModel.value = next
    }
  })

  t.on('deleteSurface', (message: A2UIMessage) => {
    if (message.type === 'deleteSurface') {
      surfaceId.value = null
      components.value = []
      dataModel.value = {}
    }
  })

  t.connect().catch((err) => {
    error.value = err as Error
    state.value = 'error'
  })

  transport = t
}

function disconnect() {
  transport?.disconnect()
  transport = null
}

onMounted(() => connect(props.agentUrl))
onUnmounted(() => disconnect())

watch(
  () => props.agentUrl,
  (newUrl) => {
    disconnect()
    connect(newUrl)
  }
)

function handleAction(action: string, context: Record<string, unknown>) {
  emit('action', action, context)

  if (transport && transport.isConnected && surfaceId.value) {
    try {
      transport.send({
        type: 'userAction',
        surfaceId: surfaceId.value,
        action,
        context,
        dataModel: dataModel.value,
      })
    } catch (err) {
      console.error('Failed to send user action:', err)
      error.value = err as Error
    }
  }
}

// Local two-way binding: an interactive component (e.g. a textfield with
// no `action` of its own) reports its new value here, merged into
// dataModel the same way an agent-pushed updateDataModel would be - so
// the next userAction's dataModel snapshot reflects what's on screen.
function handleDataChange(path: string, value: unknown) {
  const next = structuredClone(toRaw(dataModel.value))
  JSONPointer.set(next, path, value)
  dataModel.value = next
}

const errorMessage = computed(() => error.value?.message || 'Connection failed')

// Flat id -> component lookup, as the A2UI protocol represents a surface
// (component.children holds ids, not nested objects).
const componentsById = computed<Record<string, A2UIComponent>>(() =>
  Object.fromEntries(components.value.map((c) => [c.id, c]))
)

// Only render components that aren't referenced as someone else's child,
// so a child isn't rendered once at the root and again inside its parent.
const rootComponents = computed(() => {
  const childIds = new Set(components.value.flatMap((c) => c.children || []))
  return components.value.filter((c) => !childIds.has(c.id))
})
</script>

<template>
  <div v-if="state === 'connecting'" class="a2ui-renderer" role="status" aria-live="polite">
    Connecting to agent...
  </div>
  <div v-else-if="state === 'error'" class="a2ui-renderer" role="alert" aria-live="assertive">
    Error: {{ errorMessage }}
  </div>
  <div v-else-if="state === 'disconnected'" class="a2ui-renderer" role="status" aria-live="polite">
    Disconnected from agent
  </div>
  <div v-else class="a2ui-renderer" role="main">
    <ComponentMapper
      v-for="component in rootComponents"
      :key="component.id"
      :component="component"
      :components-by-id="componentsById"
      :data-model="dataModel"
      @action="handleAction"
      @data-change="handleDataChange"
    />
  </div>
</template>
