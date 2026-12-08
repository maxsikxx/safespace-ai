"""Package only source and delivery docs; never local credentials or runtime data."""
from pathlib import Path
import os
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
output = root.parent / "safespace-ai-production.zip"
excluded = {"node_modules", ".venv", ".git", "dist", "__pycache__", ".pytest_cache", ".ruff_cache", "test-results", "playwright-report", "artifacts", ".tools"}
with ZipFile(output, "w", ZIP_DEFLATED) as archive:
    for folder, directories, filenames in os.walk(root):
        directories[:] = sorted(name for name in directories if name not in excluded)
        for filename in sorted(filenames):
            file = Path(folder) / filename
            relative = file.relative_to(root)
            if file.is_symlink():
                continue
            if file.name.startswith(".env") and file.name != ".env.example":
                continue
            if file.suffix in {".pyc", ".log", ".db", ".sqlite", ".zip", ".pem", ".key", ".tsbuildinfo"}:
                continue
            archive.write(file, Path(root.name) / relative)
with ZipFile(output) as archive:
    assert archive.testzip() is None
    assert not any("/node_modules/" in name or name.endswith("/.env") for name in archive.namelist())
    print(f"Created {output.name}: {len(archive.namelist())} files, {output.stat().st_size} bytes")
