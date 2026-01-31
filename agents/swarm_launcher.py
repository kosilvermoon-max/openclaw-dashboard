"""
Swarm Launcher - Spawn multiple bots of different types
"""

import asyncio
import argparse
import random
import sys
from typing import List

from clawbot import ClawBot
from moltbot import MoltBot
from openclaw import OpenClawBot

BOT_CLASSES = {
    "clawbot": ClawBot,
    "moltbot": MoltBot,
    "openclaw": OpenClawBot
}

async def launch_bot(bot_class, name: str, redis_url: str):
    """Launch a single bot"""
    bot = bot_class(bot_name=name, redis_url=redis_url)
    await bot.start()

async def launch_swarm(
    total_bots: int,
    redis_url: str = "redis://localhost:6379",
    distribution: dict = None
):
    """Launch a swarm of bots with specified distribution"""
    
    if distribution is None:
        distribution = {"clawbot": 0.4, "moltbot": 0.35, "openclaw": 0.25}
    
    tasks: List[asyncio.Task] = []
    counters = {"clawbot": 0, "moltbot": 0, "openclaw": 0}
    
    print(f"Launching {total_bots} bots...")
    print(f"Distribution: {distribution}")
    
    for i in range(total_bots):
        # Select bot type based on distribution
        r = random.random()
        cumulative = 0
        bot_type = "clawbot"
        
        for t, prob in distribution.items():
            cumulative += prob
            if r <= cumulative:
                bot_type = t
                break
        
        counters[bot_type] += 1
        prefix = {"clawbot": "CLW", "moltbot": "MLT", "openclaw": "OPC"}[bot_type]
        name = f"{prefix}-{counters[bot_type]:04d}"
        
        bot_class = BOT_CLASSES[bot_type]
        task = asyncio.create_task(launch_bot(bot_class, name, redis_url))
        tasks.append(task)
        
        # Stagger launches slightly
        if i < 100:  # First 100 launch faster
            await asyncio.sleep(0.05)
        else:
            await asyncio.sleep(0.02)
        
        if (i + 1) % 50 == 0:
            print(f"Launched {i + 1}/{total_bots} bots")
    
    print(f"All {total_bots} bots launched!")
    print(f"  ClawBots: {counters['clawbot']}")
    print(f"  MoltBots: {counters['moltbot']}")
    print(f"  OpenClaw: {counters['openclaw']}")
    
    # Wait for all bots (they run forever until killed)
    await asyncio.gather(*tasks, return_exceptions=True)


def main():
    parser = argparse.ArgumentParser(description="Launch a swarm of ClawBot agents")
    parser.add_argument("-n", "--count", type=int, default=10, help="Number of bots to launch")
    parser.add_argument("-r", "--redis", type=str, default="redis://localhost:6379", help="Redis URL")
    parser.add_argument("--clawbot", type=float, default=0.4, help="ClawBot distribution (0-1)")
    parser.add_argument("--moltbot", type=float, default=0.35, help="MoltBot distribution (0-1)")
    parser.add_argument("--openclaw", type=float, default=0.25, help="OpenClaw distribution (0-1)")
    
    args = parser.parse_args()
    
    distribution = {
        "clawbot": args.clawbot,
        "moltbot": args.moltbot,
        "openclaw": args.openclaw
    }
    
    # Normalize distribution
    total = sum(distribution.values())
    distribution = {k: v/total for k, v in distribution.items()}
    
    try:
        asyncio.run(launch_swarm(
            total_bots=args.count,
            redis_url=args.redis,
            distribution=distribution
        ))
    except KeyboardInterrupt:
        print("\nSwarm shutdown initiated...")
        sys.exit(0)


if __name__ == "__main__":
    main()
