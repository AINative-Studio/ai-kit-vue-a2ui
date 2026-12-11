/**
 * A2UIRenderer.vue Tests
 * TDD: RED phase - Write failing tests first
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import A2UIRenderer from '../../src/components/A2UIRenderer.vue'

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

async function waitUntilOpen() {
  await new Promise((resolve) => setTimeout(resolve, 15))
  await flushPromises()
}

describe('A2UIRenderer.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    lastWebSocketInstance = null
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Basic Rendering', () => {
    it('renders without crashing', () => {
      mount(A2UIRenderer, { props: { agentUrl: 'wss://test.example.com' } })
    })

    it('shows loading state initially', () => {
      const wrapper = mount(A2UIRenderer, { props: { agentUrl: 'wss://test.example.com' } })
      expect(wrapper.text()).toMatch(/connecting/i)
    })

    it('accepts agentUrl prop changes', async () => {
      const wrapper = mount(A2UIRenderer, { props: { agentUrl: 'wss://test1.example.com' } })
      await wrapper.setProps({ agentUrl: 'wss://test2.example.com' })
      // Should not throw with a different URL
    })
  })

  describe('Component Rendering from Agent', () => {
    it('renders components from createSurface message', async () => {
      const wrapper = mount(A2UIRenderer, { props: { agentUrl: 'wss://test.example.com' } })
      await waitUntilOpen()

      const message = {
        type: 'createSurface',
        surfaceId: 'surface-1',
        components: [{ id: 'text-1', type: 'text', properties: { value: 'Hello World' } }],
        dataModel: {},
      }

      lastWebSocketInstance!.onmessage!(
        new MessageEvent('message', { data: JSON.stringify(message) })
      )
      await flushPromises()

      expect(wrapper.text()).toContain('Hello World')
    })

    it('renders multiple components', async () => {
      const wrapper = mount(A2UIRenderer, { props: { agentUrl: 'wss://test.example.com' } })
      await waitUntilOpen()

      const message = {
        type: 'createSurface',
        surfaceId: 'surface-1',
        components: [
          { id: 'text-1', type: 'text', properties: { value: 'First' } },
          { id: 'text-2', type: 'text', properties: { value: 'Second' } },
        ],
        dataModel: {},
      }

      lastWebSocketInstance!.onmessage!(
        new MessageEvent('message', { data: JSON.stringify(message) })
      )
      await flushPromises()

      expect(wrapper.text()).toContain('First')
      expect(wrapper.text()).toContain('Second')
    })
  })

  describe('Data Model Updates', () => {
    it('updates bound text without replacing the component list', async () => {
      const wrapper = mount(A2UIRenderer, { props: { agentUrl: 'wss://test.example.com' } })
      await waitUntilOpen()

      lastWebSocketInstance!.onmessage!(
        new MessageEvent('message', {
          data: JSON.stringify({
            type: 'createSurface',
            surfaceId: 'order',
            components: [{ id: 'status-1', type: 'text', properties: { value: '/order/status' } }],
            dataModel: { order: { status: 'In the oven' } },
          }),
        })
      )
      await flushPromises()
      expect(wrapper.text()).toContain('In the oven')

      lastWebSocketInstance!.onmessage!(
        new MessageEvent('message', {
          data: JSON.stringify({
            type: 'updateDataModel',
            surfaceId: 'order',
            updates: [{ path: '/order/status', operation: 'set', value: 'Out for delivery' }],
          }),
        })
      )
      await flushPromises()

      expect(wrapper.text()).toContain('Out for delivery')
      expect(wrapper.text()).not.toContain('In the oven')
    })
  })

  describe('User Action surfaceId', () => {
    it('sends userAction with the real surfaceId from createSurface', async () => {
      const wrapper = mount(A2UIRenderer, { props: { agentUrl: 'wss://test.example.com' } })
      await waitUntilOpen()

      const sendSpy = vi.spyOn(lastWebSocketInstance!, 'send')

      lastWebSocketInstance!.onmessage!(
        new MessageEvent('message', {
          data: JSON.stringify({
            type: 'createSurface',
            surfaceId: 'order-0427',
            components: [
              { id: 'cancel-btn', type: 'button', properties: { label: 'Cancel', action: 'cancel-order' } },
            ],
            dataModel: {},
          }),
        })
      )
      await flushPromises()

      await wrapper.find('button').trigger('click')
      await flushPromises()

      expect(sendSpy).toHaveBeenCalledWith(expect.stringContaining('"surfaceId":"order-0427"'))
    })
  })

  describe('Local two-way data binding', () => {
    it('includes locally-typed textfield input in the next userAction dataModel', async () => {
      const wrapper = mount(A2UIRenderer, { props: { agentUrl: 'wss://test.example.com' } })
      await waitUntilOpen()

      const sendSpy = vi.spyOn(lastWebSocketInstance!, 'send')

      lastWebSocketInstance!.onmessage!(
        new MessageEvent('message', {
          data: JSON.stringify({
            type: 'createSurface',
            surfaceId: 'order-form',
            components: [
              { id: 'name-field', type: 'textfield', properties: { label: 'Name', value: '/form/name' } },
              { id: 'submit-btn', type: 'button', properties: { label: 'Submit', action: 'submit' } },
            ],
            dataModel: { form: { name: '' } },
          }),
        })
      )
      await flushPromises()

      const input = wrapper.find('input')
      await input.setValue('Ada Lovelace')
      await wrapper.find('button').trigger('click')
      await flushPromises()

      expect(sendSpy).toHaveBeenCalledWith(expect.stringContaining('"name":"Ada Lovelace"'))
    })
  })

  describe('Action Handling', () => {
    it('emits action when user interacts', async () => {
      const wrapper = mount(A2UIRenderer, { props: { agentUrl: 'wss://test.example.com' } })
      await waitUntilOpen()

      lastWebSocketInstance!.onmessage!(
        new MessageEvent('message', {
          data: JSON.stringify({
            type: 'createSurface',
            surfaceId: 'surface-1',
            components: [
              { id: 'button-1', type: 'button', properties: { label: 'Click Me', action: 'submit' } },
            ],
            dataModel: {},
          }),
        })
      )
      await flushPromises()

      await wrapper.find('button').trigger('click')

      expect(wrapper.emitted('action')).toBeTruthy()
      expect(wrapper.emitted('action')![0]).toEqual(['submit', expect.any(Object)])
    })
  })

  describe('Error Handling', () => {
    it('shows error state on connection failure', async () => {
      class FailingWebSocket extends MockWebSocket {
        constructor(url: string) {
          super(url)
          setTimeout(() => {
            if (this.onerror) this.onerror(new Event('error'))
          }, 10)
        }
      }
      global.WebSocket = FailingWebSocket as any

      const wrapper = mount(A2UIRenderer, { props: { agentUrl: 'wss://test.example.com' } })
      await new Promise((resolve) => setTimeout(resolve, 15))
      await flushPromises()

      expect(wrapper.text()).toMatch(/error/i)

      global.WebSocket = MockWebSocket as any
    })
  })

  describe('Cleanup', () => {
    it('disconnects on unmount', async () => {
      const wrapper = mount(A2UIRenderer, { props: { agentUrl: 'wss://test.example.com' } })
      await waitUntilOpen()

      const closeSpy = vi.spyOn(lastWebSocketInstance!, 'close')
      wrapper.unmount()

      expect(closeSpy).toHaveBeenCalled()
    })
  })
})
