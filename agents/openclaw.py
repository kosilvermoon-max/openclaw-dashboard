"""
OpenClaw Agent - Open-source intelligence gathering bot
"""

import asyncio
import random
from base_agent import BaseAgent

class OpenClawBot(BaseAgent):
    """OpenClaw - Specialized for OSINT tasks"""
    
    def __init__(self, bot_name: str, **kwargs):
        super().__init__(bot_name=bot_name, bot_type="openclaw", **kwargs)
        self.intel_count = 0
    
    async def run_task(self):
        """Simulate intelligence gathering work"""
        print(f"[{self.bot_name}] Starting intel task...")
        
        while self.running:
            if self.status == "active":
                # Simulate intel gathering (varies more)
                await asyncio.sleep(random.uniform(0.2, 3.0))
                
                # Log work done
                self.intel_count += 1
                self.log_message()
                
                # Burst mode occasionally
                if random.random() < 0.1:
                    for _ in range(random.randint(2, 5)):
                        self.log_message()
                    
                # Occasionally change state
                if random.random() < 0.015:
                    self.status = "idle"
                    await asyncio.sleep(random.uniform(2, 8))
                    self.status = "active"
                    
            elif self.status == "idle":
                await asyncio.sleep(1)
            else:
                await asyncio.sleep(0.5)


if __name__ == "__main__":
    import sys
    name = sys.argv[1] if len(sys.argv) > 1 else f"OPC-{random.randint(1000, 9999)}"
    
    bot = OpenClawBot(bot_name=name)
    
    try:
        asyncio.run(bot.start())
    except KeyboardInterrupt:
        asyncio.run(bot.stop())
