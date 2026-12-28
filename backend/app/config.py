import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR.parent / ".env"

_env_data_dir = os.getenv("DATA_DIR", "").strip()
DATA_DIR = Path(_env_data_dir) if _env_data_dir else (BASE_DIR / "data")
DATA_DIR.mkdir(parents=True, exist_ok=True)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE) if ENV_FILE.exists() else None,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "智驾情报站 (DrivePulse)"
    data_dir: str = str(DATA_DIR)
    database_url: str = f"sqlite:///{(DATA_DIR / 'ad_intel.db').as_posix()}"

    # Security: set ADMIN_PASSWORD in cloud deployments to enable visitor read-only + admin login
    admin_password: str = ""
    admin_token_secret: str = ""

    # Optional static frontend directory for single-container cloud deployment
    static_dir: str = ""

    llm_api_base: str = "https://api.deepseek.com/v1"
    llm_api_key: str = ""
    llm_model: str = "deepseek-chat"

    sync_interval_minutes: int = 60

    wechat_api_endpoint: str = ""
    wechat_api_key: str = ""


settings = Settings()
