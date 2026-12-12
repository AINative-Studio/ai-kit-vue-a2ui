# Composables demo (A2UI Vue example)

Demonstrates every composable this package exports, two ways:

- **`DirectUsageDemo.vue`** - `useA2UIAgent(url)` called directly: one
  component owns its own connection, reads everything (`status`,
  `dataModel`, `sendAction`) as plain reactive refs.
- **`ProviderUsageDemo.vue`** - `<A2UIAgentProvider>` wrapping two
  children (`ConnectionIndicator.vue`, `OrderStatusCard.vue`), each
  reading the *same* shared connection via `useA2UIConnection`,
  `useComponentState`, and `useAgentAction` - only one WebSocket is
  opened for both.
- **`composables/useOrderStatusLabel.ts`** - a custom composable built
  on top of `useComponentState`, showing the pattern for layering your
  own domain-specific reactive state on A2UI's primitives instead of
  resolving JSON Pointers by hand in every component that needs them.

> **Note:** `@ainative/ai-kit-vue-a2ui` is not yet published to npm. Until
> it is, build the package first and `npm link` it into this example - see
> the repo root README's "Working with the examples" section.

## Run it

In one terminal, start the agent:

```bash
cd agent
pip install websockets
python server.py
```

In another terminal, start the client:

```bash
cd client
npm install
npm run dev
```

Open the printed local URL (typically `http://localhost:5173`). Click
either "Refresh" button and watch both sections update - they're reading
the same underlying data model shape from two independently-connected
patterns. The agent also auto-advances the order status every 30 seconds
on its own, so you'll see it update without clicking anything too.
