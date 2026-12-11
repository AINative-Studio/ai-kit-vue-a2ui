/**
 * ComponentMapper.vue Tests - remaining 11 component adapters (#3)
 * TDD: RED phase - Write failing tests first
 */
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import ComponentMapper from '../../src/components/ComponentMapper.vue'
import type { A2UIComponent } from '@ainative/ai-kit-a2ui-core/types'

function mountMapper(
  component: A2UIComponent,
  opts: { dataModel?: Record<string, unknown>; componentsById?: Record<string, A2UIComponent> } = {}
) {
  return mount(ComponentMapper, {
    props: {
      component,
      componentsById: opts.componentsById ?? {},
      dataModel: opts.dataModel ?? {},
    },
  })
}

describe('ComponentMapper.vue - additional component adapters', () => {
  describe('CheckBox', () => {
    it('renders a checkbox with a label', () => {
      const wrapper = mountMapper({
        id: 'check-1',
        type: 'checkbox',
        properties: { label: 'Agree', checked: false },
      })
      expect(wrapper.find('[role="checkbox"]').exists()).toBe(true)
      expect(wrapper.text()).toContain('Agree')
    })

    it('emits action and dataChange on toggle', async () => {
      const wrapper = mountMapper(
        { id: 'check-1', type: 'checkbox', properties: { label: 'Agree', checked: '/form/agreed', action: 'toggle' } },
        { dataModel: { form: { agreed: false } } }
      )
      await wrapper.find('[role="checkbox"]').trigger('click')

      expect(wrapper.emitted('dataChange')).toEqual([['/form/agreed', true]])
      expect(wrapper.emitted('action')![0][0]).toBe('toggle')
    })

    it('re-syncs when the bound value changes externally', async () => {
      const wrapper = mountMapper(
        { id: 'check-1', type: 'checkbox', properties: { label: 'Agree', checked: '/form/agreed' } },
        { dataModel: { form: { agreed: false } } }
      )
      expect(wrapper.find('[role="checkbox"]').attributes('aria-checked')).toBe('false')

      await wrapper.setProps({ dataModel: { form: { agreed: true } } })
      expect(wrapper.find('[role="checkbox"]').attributes('aria-checked')).toBe('true')
    })
  })

  describe('ChoicePicker', () => {
    it('renders a select trigger with a label', () => {
      const wrapper = mountMapper({
        id: 'picker-1',
        type: 'choicepicker',
        properties: { label: 'Country', options: [{ value: 'us', label: 'United States' }] },
      })
      expect(wrapper.text()).toContain('Country')
    })
  })

  describe('List', () => {
    it('renders items with labels', () => {
      const wrapper = mountMapper({
        id: 'list-1',
        type: 'list',
        properties: {
          items: [
            { id: 'a', label: 'First' },
            { id: 'b', label: 'Second' },
          ],
        },
      })
      expect(wrapper.text()).toContain('First')
      expect(wrapper.text()).toContain('Second')
    })

    it('emits action with itemId when a clickable item is clicked', async () => {
      const wrapper = mountMapper({
        id: 'list-1',
        type: 'list',
        properties: { items: [{ id: 'a', label: 'First' }], action: 'select' },
      })
      await wrapper.find('li button').trigger('click')
      expect(wrapper.emitted('action')![0]).toEqual(['select', { componentId: 'list-1', itemId: 'a' }])
    })

    it('renders an empty list gracefully', () => {
      const wrapper = mountMapper({ id: 'list-1', type: 'list', properties: {} })
      expect(wrapper.find('.a2ui-list').exists()).toBe(true)
    })
  })

  describe('Tabs', () => {
    it('renders tab triggers from properties', () => {
      const wrapper = mountMapper({
        id: 'tabs-1',
        type: 'tabs',
        properties: {
          tabs: [
            { value: 'a', label: 'Tab A', content: 'Content A' },
            { value: 'b', label: 'Tab B', content: 'Content B' },
          ],
        },
      })
      expect(wrapper.text()).toContain('Tab A')
      expect(wrapper.text()).toContain('Tab B')
    })
  })

  describe('Slider', () => {
    it('renders a slider with a label and shows the current value', () => {
      const wrapper = mountMapper({
        id: 'slider-1',
        type: 'slider',
        properties: { label: 'Volume', value: 50, min: 0, max: 100, showValue: true },
      })
      expect(wrapper.text()).toContain('Volume')
      expect(wrapper.text()).toContain('50')
    })

    it('re-syncs displayed value when the bound path changes externally', async () => {
      const wrapper = mountMapper(
        { id: 'slider-1', type: 'slider', properties: { label: 'Volume', value: '/settings/volume', showValue: true } },
        { dataModel: { settings: { volume: 10 } } }
      )
      expect(wrapper.text()).toContain('10')

      await wrapper.setProps({ dataModel: { settings: { volume: 75 } } })
      expect(wrapper.text()).toContain('75')
    })
  })

  describe('Modal', () => {
    it('renders children inside the dialog when open', async () => {
      // DialogPortal teleports its content to document.body on a tick
      // after mount, outside the wrapper's own DOM tree - assert against
      // the document after awaiting nextTick, not wrapper.text().
      const title: A2UIComponent = { id: 'title', type: 'text', properties: { value: 'Confirm' } }
      const body: A2UIComponent = { id: 'body', type: 'text', properties: { value: 'Are you sure?' } }
      mountMapper(
        { id: 'modal-1', type: 'modal', properties: { open: true }, children: ['title', 'body'] },
        { componentsById: { title, body } }
      )
      await nextTick()
      await flushPromises()

      expect(document.body.textContent).toContain('Confirm')
      expect(document.body.textContent).toContain('Are you sure?')
    })
  })

  describe('DateTimeInput', () => {
    it('shows the placeholder when no date is bound', () => {
      const wrapper = mountMapper({
        id: 'date-1',
        type: 'dateTimeInput',
        properties: { label: 'Pick a date', placeholder: 'Pick a date' },
      })
      expect(wrapper.text()).toContain('Pick a date')
    })

    it('shows a formatted date when a value is bound', () => {
      const wrapper = mountMapper(
        { id: 'date-1', type: 'dateTimeInput', properties: { label: 'Date', value: '/order/date' } },
        { dataModel: { order: { date: '2026-03-15T00:00:00.000Z' } } }
      )
      expect(wrapper.text()).toContain('2026')
    })
  })

  describe('Image', () => {
    it('renders a plain img element by default', () => {
      const wrapper = mountMapper({
        id: 'img-1',
        type: 'image',
        properties: { src: 'https://example.com/photo.jpg', alt: 'A photo' },
      })
      const img = wrapper.find('img')
      expect(img.attributes('src')).toBe('https://example.com/photo.jpg')
      expect(img.attributes('alt')).toBe('A photo')
    })

    it('resolves src from the data model via JSON Pointer', () => {
      const wrapper = mountMapper(
        { id: 'img-1', type: 'image', properties: { src: '/user/avatarUrl', alt: 'Avatar' } },
        { dataModel: { user: { avatarUrl: 'https://example.com/me.jpg' } } }
      )
      expect(wrapper.find('img').attributes('src')).toBe('https://example.com/me.jpg')
    })
  })

  describe('Video', () => {
    it('renders a video element with controls', () => {
      const wrapper = mountMapper({
        id: 'video-1',
        type: 'video',
        properties: { src: 'https://example.com/clip.mp4' },
      })
      const video = wrapper.find('video')
      expect(video.attributes('src')).toBe('https://example.com/clip.mp4')
      expect(video.attributes('controls')).toBeDefined()
    })
  })

  describe('AudioPlayer', () => {
    it('renders an audio element with an optional title', () => {
      const wrapper = mountMapper({
        id: 'audio-1',
        type: 'audioPlayer',
        properties: { src: 'https://example.com/track.mp3', title: 'My Track' },
      })
      expect(wrapper.find('audio').attributes('src')).toBe('https://example.com/track.mp3')
      expect(wrapper.text()).toContain('My Track')
    })
  })

  describe('Icon', () => {
    it('renders an icon as a non-interactive span by default', () => {
      const wrapper = mountMapper({ id: 'icon-1', type: 'icon', properties: { name: 'check' } })
      expect(wrapper.find('span.a2ui-icon').exists()).toBe(true)
    })

    it('renders as a clickable button when an action is set', async () => {
      const wrapper = mountMapper({
        id: 'icon-1',
        type: 'icon',
        properties: { name: 'trash', action: 'delete' },
      })
      const button = wrapper.find('button.a2ui-icon')
      expect(button.exists()).toBe(true)

      await button.trigger('click')
      expect(wrapper.emitted('action')![0]).toEqual(['delete', { componentId: 'icon-1' }])
    })
  })
})
