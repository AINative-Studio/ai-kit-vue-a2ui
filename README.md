# @ainative/ai-kit-vue-a2ui

> A2UI renderer for Vue 3 using the Composition API.

[![npm version](https://img.shields.io/npm/v/@ainative/ai-kit-vue-a2ui)](https://www.npmjs.com/package/@ainative/ai-kit-vue-a2ui)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![Vue](https://img.shields.io/badge/Vue-3.5-42b883.svg)](https://vuejs.org/)

Vue renderer for the [A2UI protocol (v0.9)](https://github.com/google/a2ui), which lets an AI agent dynamically generate rich, interactive user interfaces as declarative JSON. Built with [reka-ui](https://reka-ui.com) (the actively-maintained successor to radix-vue) for accessible, unstyled primitives.

## Features

- **17/17 A2UI components** - Text, Heading, Button, Container, Divider, TextField, CheckBox, Slider, Tabs, List, ChoicePicker, Modal, DateTimeInput, Image, Video, AudioPlayer, Icon
- **Composition API composables** - `useA2UIAgent`, `A2UIAgentProvider`, `useComponentState`, `useAgentAction`, `useA2UIConnection`
- **Optional Pinia store** - `useA2UIStore`, for apps that already use Pinia for global state
- **Reactive, two-way JSON Pointer data binding** - bound components re-sync on agent-pushed `updateDataModel` updates and write local interaction back to the shared data model
- **WebSocket transport with auto-reconnect**
- **Full TypeScript support**
- **95%+ test coverage**

## Prerequisites

- **Node.js** >= 18.0.0
- **Vue** 3.5.22+ (peer dependency, not bundled) - `reka-ui` requires this minimum
- A running **A2UI agent** to connect to over WebSocket - see [`examples/`](./examples) for two complete, runnable agents (Python)
- **Pinia** 2.x, only if you use `useA2UIStore` (optional peer dependency)

## Installation

```bash
npm install @ainative/ai-kit-vue-a2ui
```

```bash
yarn add @ainative/ai-kit-vue-a2ui
```

```bash
pnpm add @ainative/ai-kit-vue-a2ui
```

### Peer Dependencies

```bash
npm install vue@^3.5.22
```

If you want `useA2UIStore`, also install Pinia:

```bash
npm install pinia@^2.3.0
```

## Quick Start

The simplest integration uses the top-level `A2UIRenderer` component, which owns the connection and renders everything itself:

```vue
<script setup>
import { A2UIRenderer } from '@ainative/ai-kit-vue-a2ui'

function handleAction(action, context) {
  console.log(action, context)
}
</script>

<template>
  <A2UIRenderer agent-url="wss://agent.example.com" @action="handleAction" />
</template>
```

This is the right starting point for most apps. Reach for the composables below only when you need finer control - multiple independent surfaces, a connection shared across several components, or your own custom rendering instead of the built-in component set.

## Composition API Guide

Every composable in this package follows the same shape: it returns plain `Ref`/`ComputedRef` values, read directly in `<script setup>` or a template, with no wrapper object to unwrap.

### Pattern 1: `useA2UIAgent` directly

Use this when one component owns a connection outright:

```vue
<script setup>
import { useA2UIAgent } from '@ainative/ai-kit-vue-a2ui'

const { status, error, dataModel, sendAction } = useA2UIAgent('wss://agent.example.com')
</script>

<template>
  <p v-if="status === 'connecting'">Connecting...</p>
  <p v-else-if="status === 'error'">Error: {{ error?.message }}</p>
  <div v-else>
    <p>{{ dataModel.order?.status }}</p>
    <button @click="sendAction('refresh')">Refresh</button>
  </div>
</template>
```

`agentUrl` can also be a `Ref<string>` - the composable watches it and reconnects when it changes:

```ts
const url = ref('wss://agent-a.example.com')
const { dataModel } = useA2UIAgent(url)
// later: url.value = 'wss://agent-b.example.com' - reconnects automatically
```

### Pattern 2: `A2UIAgentProvider` + consumer composables

Use this when several components need the *same* connection - only one WebSocket is opened, shared via `provide`/`inject`:

```vue
<!-- App.vue -->
<script setup>
import { A2UIAgentProvider } from '@ainative/ai-kit-vue-a2ui'
import StatusCard from './StatusCard.vue'
import ConnectionBadge from './ConnectionBadge.vue'
</script>

<template>
  <A2UIAgentProvider agent-url="wss://agent.example.com">
    <ConnectionBadge />
    <StatusCard />
  </A2UIAgentProvider>
</template>
```

```vue
<!-- StatusCard.vue -->
<script setup>
import { useComponentState, useAgentAction } from '@ainative/ai-kit-vue-a2ui'

const [status] = useComponentState('/order/status')
const refresh = useAgentAction('refresh')
</script>

<template>
  <p>{{ status }}</p>
  <button @click="refresh()">Refresh</button>
</template>
```

See [`examples/composables-demo`](./examples/composables-demo) for both patterns side by side, plus a custom composable built on top of `useComponentState`.

## Composables Reference

### `useA2UIAgent(agentUrl, options?)`

Owns a WebSocket connection to an A2UI agent.

| Param | Type | Description |
|---|---|---|
| `agentUrl` | `string \| Ref<string>` | The agent's WebSocket URL. A `Ref` reconnects on change. |
| `options.reconnectDelayMs` | `number` | Delay before reconnecting after a disconnect. Default `1000`. |

Returns:

| Field | Type | Description |
|---|---|---|
| `status` | `Ref<'disconnected' \| 'connecting' \| 'connected' \| 'error'>` | Connection status. |
| `error` | `Ref<Error \| null>` | Last connection error, if any. |
| `surfaceId` | `Ref<string \| null>` | Current surface id, or `null` before `createSurface`. |
| `components` | `Ref<A2UIComponent[]>` | Current component list for the active surface. |
| `dataModel` | `Ref<Record<string, unknown>>` | Current data model for the active surface. |
| `sendAction` | `(action: string, context?: object) => void` | Sends a `userAction`. No-op if disconnected or no surface. |

### `A2UIAgentProvider`

A component (`<A2UIAgentProvider agent-url="..." :reconnect-delay-ms="...">`) that calls `useA2UIAgent` once and shares the result with all descendants via `provide`/`inject`. Everything inside its default slot can call `useComponentState`, `useAgentAction`, or `useA2UIConnection` without opening its own connection.

### `useA2UIAgentContext()`

Reads the nearest `<A2UIAgentProvider>`'s connection directly (the same object `useA2UIAgent` returns). Throws if called outside one. The other three composables are built on this - reach for it directly only if you need something they don't expose.

### `useComponentState(path)`

```ts
const [value, path] = useComponentState('/user/name')
```

Returns a `[ComputedRef<unknown>, string]` tuple: `value` reactively resolves the given JSON Pointer path against the shared data model (`undefined` if it doesn't resolve), and `path` is just the string you passed in, returned for convenience. Must be used within an `<A2UIAgentProvider>`.

### `useAgentAction(action)`

```ts
const submit = useAgentAction('submit')
submit({ formData: { ... } })
```

Returns a callback bound to one action name. Calling it sends a `userAction` with that name and the context you pass. Must be used within an `<A2UIAgentProvider>`.

### `useA2UIConnection()`

```ts
const { status, error } = useA2UIConnection()
```

Returns just `{ status, error }` from the shared connection - for a small connection-indicator component that doesn't need the full agent state. Must be used within an `<A2UIAgentProvider>`.

## Component Adapter Guide

`ComponentMapper` maps every A2UI component type to a Vue implementation. You won't usually render it directly - `A2UIRenderer` does that for you - but it's exported for advanced use (see the task-manager example, which wires `ComponentMapper` directly to a Pinia store).

| Component | Type | Primitive used | Notes |
|---|---|---|---|
| Text | `text` | native `<div>` | |
| Heading | `heading` | native `<h1>`-`<h6>` | `level` prop picks the tag |
| Button | `button` | native `<button>` | |
| Container | `container` | native `<div>` | Recursively renders `children` |
| Divider | `divider` | native `<hr>` | |
| TextField | `textfield` | native `<input>` + `<label>` | Re-syncs on external changes, writes back locally |
| CheckBox | `checkbox` | reka-ui `CheckboxRoot` | Re-syncs, writes back |
| Slider | `slider` | reka-ui `SliderRoot` | Re-syncs, writes back |
| ChoicePicker | `choicepicker` | reka-ui `SelectRoot` | Re-syncs, writes back |
| List | `list` | native `<ul>`/`<ol>` | Clickable items, optional dividers |
| Tabs | `tabs` | reka-ui `TabsRoot` | Properties-driven or child-component-driven |
| Modal | `modal` | reka-ui `DialogRoot` | First `text` child becomes the title |
| DateTimeInput | `dateTimeInput` | reka-ui `PopoverRoot` + `CalendarRoot` | Re-syncs, writes back |
| Image | `image` | native `<img>` | `circular: true` renders a simple avatar wrapper |
| Video | `video` | native `<video>` | |
| AudioPlayer | `audioPlayer` | native `<audio>` | |
| Icon | `icon` | `@radix-icons/vue` | Same icon names as the React renderer's icon map |

**Two-way binding**: every interactive component calls an internal `reportDataChange` helper on change, which only fires when the bound property is a JSON Pointer path (starts with `/`), not a literal default - so typing into a field, toggling a checkbox, etc. reaches the shared data model even without that component declaring its own `action`.

## Pinia Integration Guide

`useA2UIStore` wraps the same connection logic as `useA2UIAgent`, but in a [Pinia](https://pinia.vuejs.org) store instead of component-local refs. Use it when:

- You already use Pinia for other global state and want A2UI state to live alongside it
- You want the connection/surface/data model visible in **Pinia DevTools**
- You need state to survive a component unmounting (a Pinia store is a singleton per active Pinia instance - `useA2UIAgent`'s refs are torn down with the component)

```ts
// main.ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'

createApp(App).use(createPinia()).mount('#app')
```

```vue
<script setup>
import { onMounted, onUnmounted, computed } from 'vue'
import { useA2UIStore, ComponentMapper } from '@ainative/ai-kit-vue-a2ui'

const store = useA2UIStore()
onMounted(() => store.connect('wss://agent.example.com'))
onUnmounted(() => store.disconnect())

const componentsById = computed(() => Object.fromEntries(store.components.map((c) => [c.id, c])))
</script>

<template>
  <ComponentMapper
    v-for="component in store.rootComponents"
    :key="component.id"
    :component="component"
    :components-by-id="componentsById"
    :data-model="store.dataModel"
    @action="(a, c) => store.sendAction(a, c)"
  />
</template>
```

`useA2UIStore` exposes: `status`, `error`, `surfaceId`, `components`, `dataModel` (state); `getResolvedValue(path)` and `rootComponents` (getters); `connect(url)`, `disconnect()`, `sendAction(action, context?)` (actions).

> **Note**: unlike `useA2UIAgent`, the store doesn't expose a dedicated local-write-back setter for two-way binding wired directly to `ComponentMapper`'s `dataChange` event - see [`examples/task-manager`](./examples/task-manager) for the `$patch`-based pattern this requires, and why it needs `toRaw()` before `structuredClone()` (Pinia state is a reactive Proxy).

This package does not list Pinia as a hard dependency - only import from `useA2UIStore` if your app actually has Pinia installed.

## Migration from the React Renderer

If you're coming from `@ainative/ai-kit-a2ui` (the React renderer), the concepts map directly:

| React (`ai-kit-a2ui`) | Vue (`ai-kit-vue-a2ui`) | Difference |
|---|---|---|
| `<A2UIRenderer agentUrl={...} onAction={...} />` | `<A2UIRenderer agent-url="..." @action="..." />` | Props are kebab-case in templates; callbacks become `@`-events |
| `useA2UIAgent(url, options)` returning `{ status, ... }` (plain values, re-render on change) | `useA2UIAgent(url, options)` returning `{ status, ... }` (each field is a `Ref`, access via `.value` outside templates) | Same shape, Vue refs instead of React state |
| `<A2UIAgentProvider>` (React Context) | `<A2UIAgentProvider>` (provide/inject) | Same API surface, different underlying mechanism |
| `useComponentState(path)` returns `[value, path]` | `useComponentState(path)` returns `[ComputedRef<value>, path]` | Unwrap with `.value` outside the template |
| `useAgentAction(action)` returns `(context?) => void` | Same | Identical |
| `useA2UIConnection()` returns `{ status, error }` | Same shape, `Ref`s instead of plain values | |
| No store integration | `useA2UIStore` (optional Pinia) | Vue-only addition - React has no equivalent built in |
| `ComponentMapper`'s `onDataChange` prop | `ComponentMapper`'s `@data-change` event | Same two-way-binding mechanism |

The protocol-level behavior (message types, JSON Pointer resolution, re-sync on `updateDataModel`, write-back on local interaction) is identical - both renderers are built on the same `@ainative/ai-kit-a2ui-core` package.

## Deployment Guide

This package has no deployment step of its own - it's a library your app bundles. A few things to check when deploying an app that uses it:

1. **Build your app normally** (Vite, Nuxt, Vue CLI, etc.) - `@ainative/ai-kit-vue-a2ui` ships pre-built ESM/CJS with its own `.d.ts` types, so no special bundler config is required.
2. **`reka-ui` and `@radix-icons/vue` are real dependencies** of this package (not peer dependencies) - they're bundled transitively, you don't need to install them yourself.
3. **Agent URL**: don't hardcode a `ws://localhost:...` URL in production - read it from your app's own environment/config, and use `wss://` (TLS) for any non-local deployment.
4. **Pinia (if used)**: `useA2UIStore` requires `app.use(createPinia())` to have run before any component calls it - the same requirement as any other Pinia store.

## Troubleshooting

**"This composable must be used within an `<A2UIAgentProvider>`"**
You called `useComponentState`, `useAgentAction`, or `useA2UIConnection` outside an `<A2UIAgentProvider>`'s subtree. Either wrap the component in one, or use `useA2UIAgent` directly if you don't need a shared connection.

**Typed input isn't reaching the agent on submit**
Make sure the field's bound `value`/`checked`/etc. property is a JSON Pointer path (starts with `/`), not a literal string - two-way write-back only fires for bound paths. A field with a literal default (e.g. `properties: { value: 'placeholder text' }`) is intentionally not writable.

**`DataCloneError: ... could not be cloned` when wiring `ComponentMapper` to your own state**
You're calling `structuredClone()` directly on a Vue `ref`'s `.value` (or a Pinia state field) without unwrapping it first - both are reactive Proxies, which `structuredClone` can't clone. Use `toRaw()` from Vue first: `structuredClone(toRaw(yourRef.value))`. This is exactly what `A2UIRenderer`, `useA2UIAgent`, and `useA2UIStore` all do internally.

**Type-checking fails with "Could not find a declaration file for module '@ainative/ai-kit-vue-a2ui'"**
If you're developing against an unpublished/linked copy of this package (`npm link`), make sure you ran `npm run build` in the package first - `vue-tsc` and `vite build` both need to run (the package's own `build` script does this) before `dist/*.d.ts` exists.

**Dialog/Popover/Select content doesn't show up in my component test**
`reka-ui`'s portal-based components (`DialogPortal`, `PopoverPortal`, `SelectPortal`) teleport their content to `document.body` on a tick *after* mount, not synchronously, and outside your test wrapper's own DOM tree. Assert against `document.body.textContent` (not `wrapper.text()`), after `await nextTick()` and `await flushPromises()`.

**A Select/Tabs/Dialog interaction doesn't fire in a test**
`reka-ui`'s interactive components rely on pointer/focus APIs jsdom doesn't fully implement. A synthetic `.trigger('click')` often won't flip tab/select state the way a real browser click does. Either test the handler directly (`wrapper.findComponent({ name: 'TabsRoot' }).vm.$emit('update:modelValue', ...)`) or use a real browser-based test runner (Playwright, Cypress component testing) for full interaction coverage.

## Examples

See [`examples/`](./examples) for three complete, runnable apps:

- **[`task-manager`](./examples/task-manager)** - CRUD task list using `useA2UIStore` (Pinia), agent owns all data
- **[`composables-demo`](./examples/composables-demo)** - every composable, both connection patterns, a custom composable

Each example is a standalone Python `websockets` agent + a Vue client. See each example's own README for setup; all currently require `npm link` until this package is published.

## License

MIT © [AINative Studio](https://ainative.studio)

## Links

- **GitHub**: https://github.com/AINative-Studio/ai-kit-vue-a2ui
- **Core Package**: https://github.com/AINative-Studio/ai-kit-a2ui-core
- **React Renderer**: https://github.com/AINative-Studio/ai-kit-a2ui
- **A2UI Specification**: https://github.com/google/a2ui

## Support

See [SUPPORT.md](./SUPPORT.md) for how to get help.
