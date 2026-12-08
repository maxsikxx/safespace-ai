from pathlib import Path

from starlette.exceptions import HTTPException
from starlette.staticfiles import StaticFiles


class SPAFiles(StaticFiles):
    """Serve the compiled client; unknown API and missing assets remain 404."""

    async def get_response(self, path, scope):
        path = path.replace("\\", "/").lstrip("/")
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404)
        try:
            return await super().get_response(path, scope)
        except HTTPException as error:
            if (
                error.status_code == 404
                and not Path(path).suffix
                and scope["method"] in {"GET", "HEAD"}
            ):
                return await super().get_response("index.html", scope)
            raise
