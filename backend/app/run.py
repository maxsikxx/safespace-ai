import os

import uvicorn

if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "8080")),
        workers=1,
        access_log=False,
        proxy_headers=False,
        limit_concurrency=100,
        timeout_graceful_shutdown=15,
    )
