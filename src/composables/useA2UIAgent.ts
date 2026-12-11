/**
 * useA2UIAgent
 * Owns a WebSocket connection to an A2UI agent: connection status, the
 * current surface's components and data model, sending actions, and
 * auto-reconnecting after an unexpected disconnect.
 */
import { ref, onMounted, onUnmounted, watch, toRaw, type Ref } from 'vue'
import type { A2UIComponent, A2UIMessage } from '@ainative/ai-kit-a2ui-core/types'
import { A2UITransport, type TransportStatus } from '@ainative/ai-kit-a2ui-core/transport'
import { JSONPointer } from '@ainative/ai-kit-a2ui-core/json-pointer'

export interface UseA2UIAgentOptions {
  /** Delay before attempting to reconnect after a disconnect, in ms. Default 1000. */
  reconnectDelayMs?: number
}

export interface UseA2UIAgentResult {
  status: Ref<TransportStatus>
  error: Ref<Error | null>
  surfaceId: Ref<string | null>
  components: Ref<A2UIComponent[]>
  dataModel: Ref<Record<string, unknown>>
  /** Sends a userAction message for the active surface. No-op if disconnected or no surface. */
  sendAction: (action: string, context?: Record<string, unknown>) => void
}

/**
 * Connects to an A2UI agent over WebSocket and exposes its live surface
 * state as reactive refs. Reconnects automatically (with `reconnectDelayMs`
 * backoff) if the connection drops for any reason other than the
 * component unmounting.
 */
export function useA2UIAgent(
  agentUrl: string | Ref<string>,
  options: UseA2UIAgentOptions = {}
): UseA2UIAgentResult {
  const { reconnectDelayMs = 1000 } = options

  const status = ref<TransportStatus>('connecting') as Ref<TransportStatus>
  const error = ref<Error | null>(null)
  const surfaceId = ref<string | null>(null)
  const components = ref<A2UIComponent[]>([]) as Ref<A2UIComponent[]>
  const dataModel = ref<Record<string, unknown>>({})

  let transport: A2UITransport | undefined
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined
  let unmounted = false

  function connect(url: string) {
    const t = new A2UITransport(url)
    transport = t

    t.on<TransportStatus>('statusChange', (nextStatus) => {
      status.value = nextStatus

      if (nextStatus === 'disconnected' && !unmounted) {
        reconnectTimer = setTimeout(() => connect(url), reconnectDelayMs)
      }
    })

    t.on('error', (err: Error) => {
      error.value = err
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
    })
  }

  function disconnect() {
    unmounted = true
    if (reconnectTimer) clearTimeout(reconnectTimer)
    transport?.disconnect()
    transport = undefined
  }

  const resolveUrl = () => (typeof agentUrl === 'string' ? agentUrl : agentUrl.value)

  onMounted(() => {
    unmounted = false
    connect(resolveUrl())
  })
  onUnmounted(() => disconnect())

  if (typeof agentUrl !== 'string') {
    watch(agentUrl, (newUrl) => {
      disconnect()
      unmounted = false
      connect(newUrl)
    })
  }

  function sendAction(action: string, context: Record<string, unknown> = {}) {
    if (!transport || !transport.isConnected || !surfaceId.value) return

    transport.send({
      type: 'userAction',
      surfaceId: surfaceId.value,
      action,
      context,
      dataModel: toRaw(dataModel.value),
    })
  }

  return { status, error, surfaceId, components, dataModel, sendAction }
}
