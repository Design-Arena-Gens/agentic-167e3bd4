from typing import Dict, List
from fastapi import WebSocket
import json
from datetime import datetime


class ConnectionManager:
    """Manage WebSocket connections for real-time updates"""
    
    def __init__(self):
        self.active_connections: Dict[str, List[WebSocket]] = {}
        
    async def connect(self, websocket: WebSocket, user_id: str):
        """Connect a new WebSocket client"""
        await websocket.accept()
        if user_id not in self.active_connections:
            self.active_connections[user_id] = []
        self.active_connections[user_id].append(websocket)
        
    def disconnect(self, websocket: WebSocket, user_id: str):
        """Disconnect a WebSocket client"""
        if user_id in self.active_connections:
            if websocket in self.active_connections[user_id]:
                self.active_connections[user_id].remove(websocket)
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]
    
    async def send_personal_message(self, message: dict, user_id: str):
        """Send message to specific user"""
        if user_id in self.active_connections:
            message_str = json.dumps({
                **message,
                "timestamp": datetime.utcnow().isoformat()
            })
            for connection in self.active_connections[user_id]:
                try:
                    await connection.send_text(message_str)
                except Exception:
                    pass  # Connection might be closed
    
    async def broadcast(self, message: dict):
        """Broadcast message to all connected clients"""
        message_str = json.dumps({
            **message,
            "timestamp": datetime.utcnow().isoformat()
        })
        for user_connections in self.active_connections.values():
            for connection in user_connections:
                try:
                    await connection.send_text(message_str)
                except Exception:
                    pass
    
    async def send_signal_update(self, user_id: str, signal: dict):
        """Send trading signal update to user"""
        await self.send_personal_message({
            "type": "signal_update",
            "data": signal
        }, user_id)
    
    async def send_trade_update(self, user_id: str, trade: dict):
        """Send trade execution update to user"""
        await self.send_personal_message({
            "type": "trade_update",
            "data": trade
        }, user_id)
    
    async def send_analysis_complete(self, user_id: str, analysis: dict):
        """Send analysis completion notification"""
        await self.send_personal_message({
            "type": "analysis_complete",
            "data": analysis
        }, user_id)


manager = ConnectionManager()
