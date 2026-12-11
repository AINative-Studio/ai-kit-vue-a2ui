/**
 * useA2UIAgent Tests
 * TDD: RED phase - Write failing tests first
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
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
function mountComposable(agentUrl: string, options?: { reconnectDelayMs?: number }) {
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
})
