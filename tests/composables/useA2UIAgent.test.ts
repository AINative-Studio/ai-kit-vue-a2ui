/**
 * useA2UIAgent Tests
 * TDD: RED phase - Write failing tests first
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, type Ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { useA2UIAgent } from '../../src/composables/useA2UIAgent'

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

  constructor(public url: string) {
    lastWebSocketInstance = this
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN
      if (this.onopen) this.onopen(new Event('open'))
    }, 10)
  }

  send(_data: string): void {
    if (this.readyState !== MockWebSocket.OPEN) {
      throw new Error('WebSocket is not open')
    }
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

/** Mounts a host component so the composable runs inside a real setup(). */
function mountComposable(
  agentUrl: string | Ref<string>,
  options?: { reconnectDelayMs?: number }
) {
  let result: ReturnType<typeof useA2UIAgent>
  const Host = defineComponent({
    setup() {
      result = useA2UIAgent(agentUrl, options)
      return () => h('div')
    },
  })
  const wrapper = mount(Host)
  return { wrapper, get result() { return result } }
}

async function waitUntilOpen() {
  await new Promise((resolve) => setTimeout(resolve, 15))
  await flushPromises()
}

describe('useA2UIAgent', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    lastWebSocketInstance = null
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('starts in a connecting state and transitions to connected', async () => {
    const { result } = mountComposable('wss://test.example.com')
    expect(result.status.value).toBe('connecting')

    await waitUntilOpen()
    expect(result.status.value).toBe('connected')
  })

  it('applies a createSurface message to components and dataModel', async () => {
    const { result } = mountComposable('wss://test.example.com')
    await waitUntilOpen()

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'createSurface',
          surfaceId: 'surface-1',
          components: [{ id: 'text-1', type: 'text', properties: { value: 'Hello' } }],
          dataModel: { greeting: 'Hello' },
        }),
      })
    )
    await flushPromises()

    expect(result.components.value).toHaveLength(1)
    expect(result.dataModel.value).toEqual({ greeting: 'Hello' })
    expect(result.surfaceId.value).toBe('surface-1')
  })

  it('applies updateComponents add/update/remove operations', async () => {
    const { result } = mountComposable('wss://test.example.com')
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
    await flushPromises()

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
    await flushPromises()
    expect(result.components.value).toHaveLength(2)
    expect(result.components.value.find((c) => c.id === 'a')?.properties?.['value']).toBe('A2')

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'updateComponents',
          surfaceId: 'surface-1',
          updates: [{ id: 'b', operation: 'remove' }],
        }),
      })
    )
    await flushPromises()
    expect(result.components.value).toHaveLength(1)
  })

  it('removes a data model key when updateDataModel operation is remove', async () => {
    const { result } = mountComposable('wss://test.example.com')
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
    await flushPromises()

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'updateDataModel',
          surfaceId: 'surface-1',
          updates: [{ path: '/order/status', operation: 'remove' }],
        }),
      })
    )
    await flushPromises()

    expect(result.dataModel.value).toEqual({ order: {} })
  })

  it('sets error.value when the transport emits an error', async () => {
    const { result } = mountComposable('wss://test.example.com')
    await waitUntilOpen()

    lastWebSocketInstance!.onerror!(new Event('error'))
    await flushPromises()

    expect(result.error.value).toBeInstanceOf(Error)
  })

  it('reconnects automatically after an unexpected disconnect', async () => {
    const { result } = mountComposable('wss://test.example.com', { reconnectDelayMs: 10 })
    await waitUntilOpen()

    const firstInstance = lastWebSocketInstance!
    firstInstance.close()
    await nextTick()

    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(lastWebSocketInstance).not.toBe(firstInstance)

    await waitUntilOpen()
    expect(result.status.value).toBe('connected')
  })

  it('disconnects and stops reconnecting on unmount', async () => {
    const { wrapper, result } = mountComposable('wss://test.example.com', { reconnectDelayMs: 10 })
    await waitUntilOpen()

    const closeSpy = vi.spyOn(lastWebSocketInstance!, 'close')
    wrapper.unmount()

    expect(closeSpy).toHaveBeenCalled()
  })

  it('sendAction sends a userAction message for the active surface', async () => {
    const { result } = mountComposable('wss://test.example.com')
    await waitUntilOpen()

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'createSurface',
          surfaceId: 'surface-1',
          components: [],
          dataModel: {},
        }),
      })
    )
    await flushPromises()

    const sendSpy = vi.spyOn(lastWebSocketInstance!, 'send')
    result.sendAction('submit', { foo: 'bar' })

    expect(sendSpy).toHaveBeenCalledWith(
      expect.stringContaining('"type":"userAction"')
    )
  })

  it('clears surfaceId, components, and dataModel on deleteSurface', async () => {
    const { result } = mountComposable('wss://test.example.com')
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
    await flushPromises()
    expect(result.surfaceId.value).toBe('surface-1')

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', { data: JSON.stringify({ type: 'deleteSurface', surfaceId: 'surface-1' }) })
    )
    await flushPromises()

    expect(result.surfaceId.value).toBeNull()
    expect(result.components.value).toEqual([])
    expect(result.dataModel.value).toEqual({})
  })

  it('reconnects to a new URL when agentUrl is a reactive ref that changes', async () => {
    const url = ref('wss://test1.example.com')
    const { result } = mountComposable(url)
    await waitUntilOpen()

    const firstInstance = lastWebSocketInstance!
    url.value = 'wss://test2.example.com'
    await nextTick()

    expect(lastWebSocketInstance).not.toBe(firstInstance)
    expect(lastWebSocketInstance!.url).toBe('wss://test2.example.com')

    await waitUntilOpen()
    expect(result.status.value).toBe('connected')
  })
})
