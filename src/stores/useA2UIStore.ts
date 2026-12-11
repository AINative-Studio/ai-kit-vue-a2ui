/**
 * useA2UIStore (optional)
 * A Pinia-backed alternative to useA2UIAgent/A2UIAgentProvider for apps
 * that already use Pinia for global state: the connection, surface,
 * and data model live in a Pinia store (visible in Pinia DevTools,
 * persists across component unmounts) instead of component-local refs.
 *
 * This package does not require Pinia - useA2UIAgent/A2UIAgentProvider
 * work standalone. Only import from 'stores/useA2UIStore' if your app
 * already has Pinia installed.
 */
import { defineStore } from 'pinia'
import { toRaw } from 'vue'
import type { A2UIComponent, A2UIMessage } from '@ainative/ai-kit-a2ui-core/types'
import { A2UITransport, type TransportStatus } from '@ainative/ai-kit-a2ui-core/transport'
import { JSONPointer } from '@ainative/ai-kit-a2ui-core/json-pointer'

export const useA2UIStore = defineStore('a2ui', {
  state: () => ({
    status: 'disconnected' as TransportStatus,
    error: null as Error | null,
    surfaceId: null as string | null,
    components: [] as A2UIComponent[],
    dataModel: {} as Record<string, unknown>,
    _transport: null as A2UITransport | null,
  }),

  getters: {
    /** Resolves a JSON Pointer path from the current data model. */
    getResolvedValue: (state) => (path: string) => JSONPointer.resolve(state.dataModel, path),

    /** Root components: not referenced as anyone else's child. */
    rootComponents: (state): A2UIComponent[] => {
      const childIds = new Set(state.components.flatMap((c) => c.children || []))
      return state.components.filter((c) => !childIds.has(c.id))
    },
  },

  actions: {
    connect(agentUrl: string) {
      this.disconnect()

      const t = new A2UITransport(agentUrl)
      this._transport = t

      t.on<TransportStatus>('statusChange', (status) => {
        this.status = status
      })

      t.on('error', (err: Error) => {
        this.error = err
      })

      t.on('createSurface', (message: A2UIMessage) => {
        if (message.type === 'createSurface') {
          this.surfaceId = message.surfaceId
          this.components = message.components
          this.dataModel = message.dataModel || {}
        }
      })

      t.on('updateComponents', (message: A2UIMessage) => {
        if (message.type === 'updateComponents') {
          const updated = [...this.components]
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
          this.components = updated
        }
      })

      t.on('updateDataModel', (message: A2UIMessage) => {
        if (message.type === 'updateDataModel') {
          const next = structuredClone(toRaw(this.dataModel))
          for (const update of message.updates) {
            if (update.operation === 'remove') {
              JSONPointer.remove(next, update.path)
            } else {
              JSONPointer.set(next, update.path, update.value)
            }
          }
          this.dataModel = next
        }
      })

      t.on('deleteSurface', (message: A2UIMessage) => {
        if (message.type === 'deleteSurface') {
          this.surfaceId = null
          this.components = []
          this.dataModel = {}
        }
      })

      t.connect().catch((err) => {
        this.error = err as Error
      })
    },

    disconnect() {
      this._transport?.disconnect()
      this._transport = null
      this.status = 'disconnected'
    },

    sendAction(action: string, context: Record<string, unknown> = {}) {
      if (!this._transport || !this._transport.isConnected || !this.surfaceId) return

      this._transport.send({
        type: 'userAction',
        surfaceId: this.surfaceId,
        action,
        context,
        dataModel: toRaw(this.dataModel),
      })
    },
  },
})
