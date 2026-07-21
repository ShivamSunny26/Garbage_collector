import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from app.auth.jwt import decode_access_token
from app.models.user import UserRole

router = APIRouter()


class ConnectionManager:
    def __init__(self):
        self.collector_connections: dict[str, list[WebSocket]] = {}
        self.citizen_connections: dict[str, list[WebSocket]] = {}

    async def connect_collector(self, ws: WebSocket, user_id: str):
        await ws.accept()
        if user_id not in self.collector_connections:
            self.collector_connections[user_id] = []
        self.collector_connections[user_id].append(ws)

    async def connect_citizen(self, ws: WebSocket, user_id: str):
        await ws.accept()
        if user_id not in self.citizen_connections:
            self.citizen_connections[user_id] = []
        self.citizen_connections[user_id].append(ws)

    def disconnect_collector(self, user_id: str, ws: WebSocket):
        if user_id in self.collector_connections:
            self.collector_connections[user_id] = [w for w in self.collector_connections[user_id] if w != ws]
            if not self.collector_connections[user_id]:
                del self.collector_connections[user_id]

    def disconnect_citizen(self, user_id: str, ws: WebSocket):
        if user_id in self.citizen_connections:
            self.citizen_connections[user_id] = [w for w in self.citizen_connections[user_id] if w != ws]
            if not self.citizen_connections[user_id]:
                del self.citizen_connections[user_id]

    async def broadcast_to_collectors(self, user_ids: list[str], message: dict):
        sent = set()
        for uid in user_ids:
            if uid in self.collector_connections:
                for ws in self.collector_connections[uid]:
                    try:
                        await ws.send_json(message)
                        sent.add(uid)
                    except Exception:
                        pass

    async def notify_citizen(self, user_id: str, message: dict):
        if user_id in self.citizen_connections:
            for ws in self.citizen_connections[user_id]:
                try:
                    await ws.send_json(message)
                except Exception:
                    pass


manager = ConnectionManager()


@router.websocket("/ws/collector")
async def collector_ws(websocket: WebSocket, token: str = Query(...)):
    payload = decode_access_token(token)
    if not payload or payload.get("role") != UserRole.collector.value:
        await websocket.close(code=4001)
        return
    user_id = payload["sub"]
    await manager.connect_collector(websocket, user_id)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect_collector(user_id, websocket)


@router.websocket("/ws/citizen")
async def citizen_ws(websocket: WebSocket, token: str = Query(...)):
    payload = decode_access_token(token)
    if not payload or payload.get("role") != UserRole.citizen.value:
        await websocket.close(code=4001)
        return
    user_id = payload["sub"]
    await manager.connect_citizen(websocket, user_id)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect_citizen(user_id, websocket)
