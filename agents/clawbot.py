"""
ClawBot Agent - Web crawling and data extraction bot
"""

import asyncio
import random
from base_agent import BaseAgent

class ClawBot(BaseAgent):
    """ClawBot - Specialized for web crawling tasks"""
    
    def __init__(self, bot_name: str, **kwargs):
        super().__init__(bot_name=bot_name, bot_type="clawbot", **kwargs)
        self.crawl_count = 0
    
    async def run_task(self):
        """Simulate web crawling work"""
        print(f"[{self.bot_name}] Starting crawl task...")
        
        while self.running:
            if self.status == "active":
                # Simulate crawling work
                await asyncio.sleep(random.uniform(0.5, 2.0))
                
                # Log work done
                self.crawl_count += 1
                self.log_message()
                
                # Occasionally change state
                if random.random() < 0.01:
                    self.status = "idle"
                    await asyncio.sleep(random.uniform(5, 15))
                    self.status = "active"
                    
            elif self.status == "idle":
                await asyncio.sleep(1)
            else:
                await asyncio.sleep(0.5)


if __name__ == "__main__":
    import sys
    name = sys.argv[1] if len(sys.argv) > 1 else f"CLW-{random.randint(1000, 9999)}"
    
    bot = ClawBot(bot_name=name)
    
    try:
        asyncio.run(bot.start())
    except KeyboardInterrupt:
        asyncio.run(bot.stop())
