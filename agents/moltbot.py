"""
MoltBot Agent - Data transformation and processing bot
"""

import asyncio
import random
from base_agent import BaseAgent

class MoltBot(BaseAgent):
    """MoltBot - Specialized for data transformation tasks"""
    
    def __init__(self, bot_name: str, **kwargs):
        super().__init__(bot_name=bot_name, bot_type="moltbot", **kwargs)
        self.transform_count = 0
    
    async def run_task(self):
        """Simulate data transformation work"""
        print(f"[{self.bot_name}] Starting transform task...")
        
        while self.running:
            if self.status == "active":
                # Simulate processing work
                await asyncio.sleep(random.uniform(0.3, 1.5))
                
                # Log work done
                self.transform_count += 1
                self.log_message()
                
                # Higher message rate than ClawBot
                if random.random() < 0.3:
                    self.log_message()
                    
                # Occasionally change state
                if random.random() < 0.02:
                    self.status = "idle"
                    await asyncio.sleep(random.uniform(3, 10))
                    self.status = "active"
                    
            elif self.status == "idle":
                await asyncio.sleep(1)
            else:
                await asyncio.sleep(0.5)


if __name__ == "__main__":
    import sys
    name = sys.argv[1] if len(sys.argv) > 1 else f"MLT-{random.randint(1000, 9999)}"
    
    bot = MoltBot(bot_name=name)
    
    try:
        asyncio.run(bot.start())
    except KeyboardInterrupt:
        asyncio.run(bot.stop())
