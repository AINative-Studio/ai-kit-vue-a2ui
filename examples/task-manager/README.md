# Task manager (A2UI Vue example)

A task list with add/delete, where the agent owns the task data and
pushes `updateComponents`/`updateDataModel` for every change - the
client has no CRUD logic of its own, only A2UI rendering.

Uses `useA2UIStore` (Pinia) directly instead of `A2UIRenderer`/
`useA2UIAgent`, to demonstrate the optional Pinia integration: the
store's state is visible in Pinia DevTools and survives this app's root
component unmounting, unlike `useA2UIAgent`'s component-local refs.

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

Open the printed local URL (typically `http://localhost:5173`). Type a
task title and click "Add task"; click any task to delete it.
