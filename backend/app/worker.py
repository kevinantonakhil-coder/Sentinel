import json
import time
import redis

from .config import settings

INGESTION_QUEUE = "sentinel:ingestion_queue"


def run_worker() -> None:
    client = redis.Redis.from_url(settings.redis_url, decode_responses=True)
    print(f"SENTINEL async worker listening on {INGESTION_QUEUE}...")
    while True:
        item = client.blpop(INGESTION_QUEUE, timeout=5)
        if not item:
            continue
        _, raw_payload = item
        try:
            event = json.loads(raw_payload)
            # Placeholder hook for OCSF normalization, IOC matching, and detection evaluation
            print(f"Processed queued event: {event.get('id', 'unknown')}")
        except Exception as exc:
            print(f"Failed processing queued payload: {exc}")
            time.sleep(0.5)


if __name__ == "__main__":
    run_worker()
