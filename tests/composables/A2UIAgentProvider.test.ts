/**
 * A2UIAgentProvider / useComponentState / useAgentAction / useA2UIConnection
 * TDD: RED phase - Write failing tests first
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import A2UIAgentProvider from '../../src/components/A2UIAgentProvider.vue'
import { useComponentState } from '../../src/composables/useComponentState'
import { useAgentAction } from '../../src/composables/useAgentAction'
import { useA2UIConnection } from '../../src/composables/useA2UIConnection'
import { useA2UIAgentContext } from '../../src/composables/useA2UIAgentContext'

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

function mountWithProvider(Child: ReturnType<typeof defineComponent>) {
  const Root = defineComponent({
    setup() {
      return () => h(A2UIAgentProvider, { agentUrl: 'wss://test.example.com' }, () => h(Child))
    },
  })
  return mount(Root)
}

async function createSurfaceWithDataModel(dataModel: Record<string, unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 15))
  await flushPromises()

  lastWebSocketInstance!.onmessage!(
    new MessageEvent('message', {
      data: JSON.stringify({
        type: 'createSurface',
        surfaceId: 'surface-1',
        components: [],
        dataModel,
      }),
    })
  )
  await flushPromises()
}

describe('useA2UIConnection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    lastWebSocketInstance = null
  })

  it('reflects the shared connection status', async () => {
    let status: any
    const Child = defineComponent({
      setup() {
        status = useA2UIConnection().status
        return () => h('div')
      },
    })
    mountWithProvider(Child)

    expect(status.value).toBe('connecting')
    await new Promise((resolve) => setTimeout(resolve, 15))
    await flushPromises()
    expect(status.value).toBe('connected')
  })
})

describe('useComponentState', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    lastWebSocketInstance = null
  })

  it('returns the current value at a JSON Pointer path', async () => {
    let value: any
    const Child = defineComponent({
      setup() {
        ;[value] = useComponentState('/user/name')
        return () => h('div')
      },
    })
    mountWithProvider(Child)
    await createSurfaceWithDataModel({ user: { name: 'Ada' } })

    expect(value.value).toBe('Ada')
  })

  it('updates when updateDataModel changes the bound path', async () => {
    let value: any
    const Child = defineComponent({
      setup() {
        ;[value] = useComponentState('/user/name')
        return () => h('div')
      },
    })
    mountWithProvider(Child)
    await createSurfaceWithDataModel({ user: { name: 'Ada' } })
    expect(value.value).toBe('Ada')

    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'updateDataModel',
          surfaceId: 'surface-1',
          updates: [{ path: '/user/name', operation: 'set', value: 'Grace' }],
        }),
      })
    )
    await flushPromises()

    expect(value.value).toBe('Grace')
  })
})

describe('useAgentAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    lastWebSocketInstance = null
  })

  it('sends a userAction message for the active surface when invoked', async () => {
    let action: (context?: Record<string, unknown>) => void
    const Child = defineComponent({
      setup() {
        action = useAgentAction('submit')
        return () => h('div')
      },
    })
    mountWithProvider(Child)
    await createSurfaceWithDataModel({})

    action!({ componentId: 'button-1' })

    expect(lastWebSocketInstance!.sent).toHaveLength(1)
    const sent = JSON.parse(lastWebSocketInstance!.sent[0])
    expect(sent).toMatchObject({
      type: 'userAction',
      surfaceId: 'surface-1',
      action: 'submit',
      context: { componentId: 'button-1' },
    })
  })
})

describe('useA2UIAgentContext', () => {
  it('throws when used outside an A2UIAgentProvider', () => {
    const Orphan = defineComponent({
      setup() {
        useA2UIAgentContext()
        return () => h('div')
      },
    })

    expect(() => mount(Orphan)).toThrow('This composable must be used within an <A2UIAgentProvider>')
  })
})
