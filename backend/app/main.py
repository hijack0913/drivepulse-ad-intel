from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import BASE_DIR, settings
from app.database import Base, SessionLocal, engine
from app.routers import articles, auth, briefings, settings as settings_router, sources
from app.services.scheduler import shutdown_scheduler, start_scheduler
from app.services.seed import seed_initial_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()

    start_scheduler()
    try:
        yield
    finally:
        shutdown_scheduler()


app = FastAPI(
    title=settings.app_name,
    version="1.1.0",
    description="智能驾驶行业动态与学术前沿自动搜集、AI研读与每日简报平台",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(articles.router)
app.include_router(sources.router)
app.include_router(briefings.router)
app.include_router(settings_router.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "app": settings.app_name}


def _resolve_static_dir() -> Path | None:
    candidates = []
    if settings.static_dir:
        candidates.append(Path(settings.static_dir))
    candidates.extend(
        [
            Path("/app/static"),
            BASE_DIR / "static",
            BASE_DIR.parent / "frontend" / "dist",
        ]
    )
    for c in candidates:
        if (c / "index.html").is_file():
            return c
    return None


STATIC_DIR = _resolve_static_dir()
if STATIC_DIR is not None:
    assets_dir = STATIC_DIR / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        target_file = (STATIC_DIR / full_path).resolve()
        try:
            target_file.relative_to(STATIC_DIR.resolve())
            if full_path and target_file.is_file():
                return FileResponse(str(target_file))
        except ValueError:
            pass
        return FileResponse(str(STATIC_DIR / "index.html"))
