"""
Composables demo A2UI agent.

A simple order-status surface: the agent pushes periodic
updateDataModel status changes, and accepts a "refresh" userAction that
immediately advances to the next status. Just enough surface state to
exercise useComponentState (reading /order/status, /order/eta), and
useAgentAction (sending "refresh").

Usage:
    pip install websockets
    python server.py
"""

import asyncio
import json

import websockets

SURFACE_ID = "order-status"
STATUSES = ["preparing", "out for delivery", "delivered"]


def build_create_surface_message() -> dict:
    return {
        "type": "createSurface",
        "surfaceId": SURFACE_ID,
        "components": [
            {"id": "status-text", "type": "text", "properties": {"value": "/order/status"}},
            {"id": "eta-text", "type": "text", "properties": {"value": "/order/eta"}},
            {
                "id": "refresh-button",
                "type": "button",
                "properties": {"label": "Refresh status", "action": "refresh"},
            },
        ],
        "dataModel": {"order": {"status": STATUSES[0], "eta": "25 min"}},
    }


def status_update_message(index: int) -> dict:
    etas = ["25 min", "10 min", "Delivered!"]
    return {
        "type": "updateDataModel",
        "surfaceId": SURFACE_ID,
        "updates": [
            {"path": "/order/status", "operation": "set", "value": STATUSES[index]},
            {"path": "/order/eta", "operation": "set", "value": etas[index]},
        ],
    }


async def handle_connection(websocket):
    status_index = 0
    await websocket.send(json.dumps(build_create_surface_message()))

    async def auto_advance():
        nonlocal status_index
        while status_index < len(STATUSES) - 1:
            # 30s, not a few seconds: long enough that a person reading the
            # demo (or clicking "Refresh") sees the effect of their own
            # action before the background timer advances it again.
            await asyncio.sleep(30)
            status_index += 1
            await websocket.send(json.dumps(status_update_message(status_index)))

    advance_task = asyncio.create_task(auto_advance())

    try:
        async for raw_message in websocket:
            message = json.loads(raw_message)
            if message.get("type") == "userAction" and message.get("action") == "refresh":
                if status_index < len(STATUSES) - 1:
                    status_index += 1
                    await websocket.send(json.dumps(status_update_message(status_index)))
    finally:
        advance_task.cancel()


async def main():
    async with websockets.serve(handle_connection, "localhost", 8769):
        print("Composables demo agent listening on ws://localhost:8769")
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
