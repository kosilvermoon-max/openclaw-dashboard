"""
ClawBot Base Agent
Abstract base class for all bot types with telemetry, heartbeat, and auto-reconnect
"""

import asyncio
import json
import uuid
import socket
import time
import random
from abc import ABC, abstractmethod
from datetime import datetime
from typing import Optional, Dict, Any

import psutil
import redis.asyncio as redis

class BaseAgent(ABC):
    """Abstract base class for ClawBot agents"""
    
    def __init__(
        self,
        bot_name: str,
        bot_type: str,
        redis_url: str = "redis://localhost:6379",
        heartbeat_interval: float = 15.0
    ):
        self.bot_id = str(uuid.uuid4())
        self.bot_name = bot_name
        self.bot_type = bot_type
        self.session_id = str(uuid.uuid4())
        self.status = "active"
        
        # Network info
        self.host_ip = self._get_local_ip()
        self.host_country = self._get_country()
        self.latitude, self.longitude = self._get_location()
        
        # Telemetry
        self.cpu_usage = 0.0
        self.memory_usage = 0.0
        self.message_rate = 0
        self.messages_sent = 0
        self.start_time = time.time()
        self.last_heartbeat = datetime.now()
        
        # Redis
        self.redis_url = redis_url
        self.redis: Optional[redis.Redis] = None
        self.pubsub: Optional[redis.client.PubSub] = None
        
        # Control
        self.heartbeat_interval = heartbeat_interval
        self.running = False
        self._reconnect_attempts = 0
        self._max_reconnect_attempts = 10
        
    def _get_local_ip(self) -> str:
        """Get local IP address"""
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            s.close()
            return ip
        except:
            return "127.0.0.1"
    
    def _get_country(self) -> str:
        """Get country code (placeholder - use GeoIP in production)"""
        countries = ["US", "GB", "DE", "FR", "JP", "CN", "IN", "BR", "AU", "CA", "KR", "SG"]
        return random.choice(countries)
    
    def _get_location(self) -> tuple:
        """Get lat/lng (placeholder - use GeoIP in production)"""
        locations = {
            "US": (37.09, -95.71), "GB": (55.38, -3.44), "DE": (51.17, 10.45),
            "FR": (46.23, 2.21), "JP": (36.20, 138.25), "CN": (35.86, 104.20),
            "IN": (20.59, 78.96), "BR": (-14.24, -51.93), "AU": (-25.27, 133.78),
            "CA": (56.13, -106.35), "KR": (35.91, 127.77), "SG": (1.35, 103.82)
        }
        loc = locations.get(self.host_country, (0, 0))
        # Add some randomness
        return (loc[0] + random.uniform(-5, 5), loc[1] + random.uniform(-5, 5))
    
    def _collect_telemetry(self) -> Dict[str, Any]:
        """Collect system telemetry"""
        self.cpu_usage = psutil.cpu_percent()
        self.memory_usage = psutil.virtual_memory().percent
        self.last_heartbeat = datetime.now()
        
        return {
            "bot_id": self.bot_id,
            "bot_name": self.bot_name,
            "bot_type": self.bot_type,
            "status": self.status,
            "session_id": self.session_id,
            "host_ip": self.host_ip,
            "host_country": self.host_country,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "cpu_usage": self.cpu_usage,
            "memory_usage": self.memory_usage,
            "message_rate": self.message_rate,
            "uptime": int(time.time() - self.start_time),
            "last_heartbeat": self.last_heartbeat.isoformat()
        }
    
    async def _connect_redis(self):
        """Connect to Redis with retry logic"""
        while self._reconnect_attempts < self._max_reconnect_attempts:
            try:
                self.redis = await redis.from_url(self.redis_url)
                await self.redis.ping()
                self.pubsub = self.redis.pubsub()
                await self.pubsub.subscribe("bot_commands")
                print(f"[{self.bot_name}] Connected to Redis")
                self._reconnect_attempts = 0
                return True
            except Exception as e:
                self._reconnect_attempts += 1
                print(f"[{self.bot_name}] Redis connection failed ({self._reconnect_attempts}): {e}")
                await asyncio.sleep(2 ** self._reconnect_attempts)
        
        print(f"[{self.bot_name}] Max reconnect attempts reached")
        return False
    
    async def _heartbeat_loop(self):
        """Send heartbeat telemetry every interval"""
        while self.running:
            try:
                telemetry = self._collect_telemetry()
                if self.redis:
                    await self.redis.publish("bot_telemetry", json.dumps(telemetry))
                
                # Calculate message rate (messages per second since last heartbeat)
                self.message_rate = self.messages_sent
                self.messages_sent = 0
                
            except redis.ConnectionError:
                print(f"[{self.bot_name}] Lost Redis connection, reconnecting...")
                await self._connect_redis()
            except Exception as e:
                print(f"[{self.bot_name}] Heartbeat error: {e}")
            
            await asyncio.sleep(self.heartbeat_interval)
    
    async def _command_listener(self):
        """Listen for commands from backend"""
        while self.running:
            try:
                if self.pubsub:
                    message = await self.pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
                    if message and message["type"] == "message":
                        await self._handle_command(json.loads(message["data"]))
            except Exception as e:
                print(f"[{self.bot_name}] Command listener error: {e}")
            await asyncio.sleep(0.1)
    
    async def _handle_command(self, cmd: Dict[str, Any]):
        """Handle incoming commands"""
        if cmd.get("bot_id") and cmd["bot_id"] != self.bot_id:
            return  # Not for us
            
        command = cmd.get("command")
        print(f"[{self.bot_name}] Received command: {command}")
        
        if command == "stop":
            self.status = "inactive"
            self.running = False
        elif command == "pause":
            self.status = "idle"
        elif command == "resume":
            self.status = "active"
        elif command == "kill":
            self.status = "dead"
            self.running = False
    
    @abstractmethod
    async def run_task(self):
        """Main task loop - implement in subclass"""
        pass
    
    async def start(self):
        """Start the agent"""
        print(f"[{self.bot_name}] Starting ({self.bot_type})...")
        self.running = True
        
        if not await self._connect_redis():
            print(f"[{self.bot_name}] Running in offline mode")
        
        # Run all loops concurrently
        await asyncio.gather(
            self._heartbeat_loop(),
            self._command_listener(),
            self.run_task()
        )
    
    async def stop(self):
        """Stop the agent gracefully"""
        print(f"[{self.bot_name}] Stopping...")
        self.running = False
        self.status = "inactive"
        
        if self.redis:
            await self.redis.close()
        
        print(f"[{self.bot_name}] Stopped")
    
    def log_message(self):
        """Log a message (call this when actual work is done)"""
        self.messages_sent += 1
