/**
 * useA2UIStore (Pinia) Tests
 * TDD: RED phase - Write failing tests first
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useA2UIStore } from '../../src/stores/useA2UIStore'

let lastWebSocketInstance: MockWebSocket | null = null

class MockWebSocket {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSING = 2
  static CLOSED = 3

  readyState = MockWebSocket.CONNECTING
  onopen: ((event: Event) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  sent: string[] = []

  constructor(public url: string) {
    lastWebSocketInstance = this
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN
      if (this.onopen) this.onopen(new Event('open'))
    }, 10)
  }

  send(data: string): void {
    if (this.readyState !== MockWebSocket.OPEN) {
      throw new Error('WebSocket is not open')
    }
    this.sent.push(data)
  }

  close(): void {
    this.readyState = MockWebSocket.CLOSED
    if (this.onclose) this.onclose(new CloseEvent('close'))
  }
}

class MockCloseEvent extends Event {
  constructor(type: string) {
    super(type)
  }
}
global.CloseEvent = MockCloseEvent as any
global.WebSocket = MockWebSocket as any

async function waitUntilOpen() {
  await new Promise((resolve) => setTimeout(resolve, 15))
}

describe('useA2UIStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    lastWebSocketInstance = null
  })

  it('starts disconnected with empty state', () => {
    const store = useA2UIStore()
    expect(store.status).toBe('disconnected')
    expect(store.components).toEqual([])
    expect(store.dataModel).toEqual({})
  })

  it('connects and tracks status', async () => {
    const store = useA2UIStore()
    store.connect('wss://test.example.com')

    expect(store.status).toBe('connecting')
    await waitUntilOpen()
    expect(store.status).toBe('connected')
  })

  it('applies createSurface into store state', async () => {
    const store = useA2UIStore()
    store.connect('wss://test.example.com')
    await waitUntilOpen()

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'createSurface',
          surfaceId: 'surface-1',
          components: [{ id: 'text-1', type: 'text', properties: { value: 'Hi' } }],
          dataModel: { greeting: 'Hi' },
        }),
      })
    )

    expect(store.surfaceId).toBe('surface-1')
    expect(store.components).toHaveLength(1)
    expect(store.dataModel).toEqual({ greeting: 'Hi' })
  })

  it('applies updateComponents add/update/remove operations', async () => {
    const store = useA2UIStore()
    store.connect('wss://test.example.com')
    await waitUntilOpen()

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'createSurface',
          surfaceId: 'surface-1',
          components: [{ id: 'a', type: 'text', properties: { value: 'A' } }],
          dataModel: {},
        }),
      })
    )

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'updateComponents',
          surfaceId: 'surface-1',
          updates: [
            { id: 'b', operation: 'add', component: { id: 'b', type: 'text', properties: { value: 'B' } } },
            { id: 'a', operation: 'update', component: { id: 'a', type: 'text', properties: { value: 'A2' } } },
          ],
        }),
      })
    )
    expect(store.components).toHaveLength(2)
    expect(store.components.find((c) => c.id === 'a')?.properties?.['value']).toBe('A2')

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'updateComponents',
          surfaceId: 'surface-1',
          updates: [{ id: 'b', operation: 'remove' }],
        }),
      })
    )
    expect(store.components).toHaveLength(1)
  })

  it('applies updateDataModel set/remove operations', async () => {
    const store = useA2UIStore()
    store.connect('wss://test.example.com')
    await waitUntilOpen()

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'createSurface',
          surfaceId: 'surface-1',
          components: [],
          dataModel: { order: { status: 'pending' } },
        }),
      })
    )

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'updateDataModel',
          surfaceId: 'surface-1',
          updates: [{ path: '/order/status', operation: 'set', value: 'shipped' }],
        }),
      })
    )
    expect(store.dataModel).toEqual({ order: { status: 'shipped' } })

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'updateDataModel',
          surfaceId: 'surface-1',
          updates: [{ path: '/order/status', operation: 'remove' }],
        }),
      })
    )
    expect(store.dataModel).toEqual({ order: {} })
  })

  it('deleteSurface clears surfaceId, components, and dataModel', async () => {
    const store = useA2UIStore()
    store.connect('wss://test.example.com')
    await waitUntilOpen()

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'createSurface',
          surfaceId: 'surface-1',
          components: [{ id: 'a', type: 'text', properties: {} }],
          dataModel: { x: 1 },
        }),
      })
    )
    expect(store.surfaceId).toBe('surface-1')

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', { data: JSON.stringify({ type: 'deleteSurface', surfaceId: 'surface-1' }) })
    )

    expect(store.surfaceId).toBeNull()
    expect(store.components).toEqual([])
    expect(store.dataModel).toEqual({})
  })

  it('rootComponents excludes components referenced as someone else\'s child', async () => {
    const store = useA2UIStore()
    store.connect('wss://test.example.com')
    await waitUntilOpen()

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'createSurface',
          surfaceId: 'surface-1',
          components: [
            { id: 'parent', type: 'container', children: ['child'] },
            { id: 'child', type: 'text', properties: { value: 'Child' } },
          ],
          dataModel: {},
        }),
      })
    )

    expect(store.rootComponents.map((c) => c.id)).toEqual(['parent'])
  })

  it('getResolvedValue resolves a JSON Pointer path from dataModel', async () => {
    const store = useA2UIStore()
    store.connect('wss://test.example.com')
    await waitUntilOpen()

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'createSurface',
          surfaceId: 'surface-1',
          components: [],
          dataModel: { user: { name: 'Ada' } },
        }),
      })
    )

    expect(store.getResolvedValue('/user/name')).toBe('Ada')
  })

  it('sendAction sends a userAction for the active surface', async () => {
    const store = useA2UIStore()
    store.connect('wss://test.example.com')
    await waitUntilOpen()

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({ type: 'createSurface', surfaceId: 'surface-1', components: [], dataModel: {} }),
      })
    )

    store.sendAction('submit', { foo: 'bar' })

    expect(lastWebSocketInstance!.sent).toHaveLength(1)
    const sent = JSON.parse(lastWebSocketInstance!.sent[0])
    expect(sent).toMatchObject({ type: 'userAction', surfaceId: 'surface-1', action: 'submit' })
  })

  it('state persists when the store is re-requested (same pinia instance)', async () => {
    const storeA = useA2UIStore()
    storeA.connect('wss://test.example.com')
    await waitUntilOpen()

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({ type: 'createSurface', surfaceId: 'surface-1', components: [], dataModel: { x: 1 } }),
      })
    )

    // Simulates a second component calling useA2UIStore() after the first
    // unmounts - Pinia stores are singletons per active Pinia instance.
    const storeB = useA2UIStore()
    expect(storeB.dataModel).toEqual({ x: 1 })
    expect(storeB.surfaceId).toBe('surface-1')
  })

  it('disconnect() tears down the connection', async () => {
    const store = useA2UIStore()
    store.connect('wss://test.example.com')
    await waitUntilOpen()

    const closeSpy = vi.spyOn(lastWebSocketInstance!, 'close')
    store.disconnect()

    expect(closeSpy).toHaveBeenCalled()
    expect(store.status).toBe('disconnected')
  })
})
