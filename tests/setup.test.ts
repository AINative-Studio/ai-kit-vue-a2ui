/**
 * Package setup smoke test (#1): proves the build toolchain actually
 * works - an SFC mounts, Vitest + @vue/test-utils run, and the package's
 * root export resolves.
 */
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { VERSION } from '../src/index'

describe('package setup', () => {
  it('exports a VERSION string', () => {
    expect(VERSION).toBe('0.1.0-alpha.1')
  })

  it('mounts a Vue SFC-equivalent component via test-utils', () => {
    const Hello = defineComponent({
      props: { name: { type: String, required: true } },
      setup(props) {
        return () => h('div', `Hello, ${props.name}`)
      },
    })

    const wrapper = mount(Hello, { props: { name: 'A2UI' } })
    expect(wrapper.text()).toBe('Hello, A2UI')
  })
})
