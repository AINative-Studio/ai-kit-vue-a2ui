"""
Vue 3 task manager A2UI agent.

Generates a task list UI with add/edit/delete, where the agent owns the
task data and pushes updateComponents/updateDataModel messages for every
change - the client has no CRUD logic of its own, only A2UI rendering.

Usage:
    pip install websockets
    python server.py
"""

import asyncio
import json
import uuid

import websockets

SURFACE_ID = "task-manager"


def task_list_component(tasks: list[dict]) -> dict:
    return {
        "id": "task-list",
        "type": "list",
        "properties": {
            "items": [
                {"id": t["id"], "label": t["title"], "description": t.get("status", "")}
                for t in tasks
            ],
            "action": "select-task",
            "clickable": True,
        },
    }


def build_create_surface_message(tasks: list[dict]) -> dict:
    return {
        "type": "createSurface",
        "surfaceId": SURFACE_ID,
        "components": [
            {"id": "heading-1", "type": "heading", "properties": {"level": 2, "value": "Tasks"}},
            task_list_component(tasks),
            {
                "id": "new-task-field",
                "type": "textfield",
                "properties": {"label": "New task", "value": "/form/newTaskTitle"},
            },
            {
                "id": "add-button",
                "type": "button",
                "properties": {"label": "Add task", "action": "add-task"},
            },
            {"id": "status-text", "type": "text", "properties": {"value": "/form/status"}},
        ],
        "dataModel": {"form": {"newTaskTitle": "", "status": f"{len(tasks)} task(s)"}},
    }


async def handle_connection(websocket):
    tasks: list[dict] = [
        {"id": "t1", "title": "Write Vue example", "status": "in progress"},
        {"id": "t2", "title": "Review PR", "status": "todo"},
    ]

    await websocket.send(json.dumps(build_create_surface_message(tasks)))

    async for raw_message in websocket:
        message = json.loads(raw_message)
        if message.get("type") != "userAction":
            continue

        action = message.get("action", "")
        data_model = message.get("dataModel") or {}

        if action == "add-task":
            title = (data_model.get("form", {}) or {}).get("newTaskTitle", "").strip()
            if title:
                new_task = {"id": f"t{uuid.uuid4().hex[:6]}", "title": title, "status": "todo"}
                tasks.append(new_task)

                await websocket.send(
                    json.dumps(
                        {
                            "type": "updateComponents",
                            "surfaceId": SURFACE_ID,
                            "updates": [
                                {
                                    "id": "task-list",
                                    "operation": "update",
                                    "component": task_list_component(tasks),
                                }
                            ],
                        }
                    )
                )
                await websocket.send(
                    json.dumps(
                        {
                            "type": "updateDataModel",
                            "surfaceId": SURFACE_ID,
                            "updates": [
                                {"path": "/form/newTaskTitle", "operation": "set", "value": ""},
                                {
                                    "path": "/form/status",
                                    "operation": "set",
                                    "value": f"{len(tasks)} task(s)",
                                },
                            ],
                        }
                    )
                )

        elif action == "select-task":
            item_id = message.get("context", {}).get("itemId")
            tasks = [t for t in tasks if t["id"] != item_id]

            await websocket.send(
                json.dumps(
                    {
                        "type": "updateComponents",
                        "surfaceId": SURFACE_ID,
                        "updates": [
                            {
                                "id": "task-list",
                                "operation": "update",
                                "component": task_list_component(tasks),
                            }
                        ],
                    }
                )
            )
            await websocket.send(
                json.dumps(
                    {
                        "type": "updateDataModel",
                        "surfaceId": SURFACE_ID,
                        "updates": [
                            {
                                "path": "/form/status",
                                "operation": "set",
                                "value": f"{len(tasks)} task(s)",
                            }
                        ],
                    }
                )
            )


async def main():
    async with websockets.serve(handle_connection, "localhost", 8768):
        print("Task manager agent listening on ws://localhost:8768")
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
