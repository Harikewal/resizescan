"""Application configuration via environment variables."""

from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    APP_NAME: str = "ResizeScan"
    APP_TAGLINE: str = "Photo KB Resizer, Doc Scanner & PDF Tools"
    SITE_URL: str = "http://127.0.0.1:8000"
    CONTACT_EMAIL: str = "support@resizescan.example"
    ENVIRONMENT: str = "development"

    # Database config: "auto" (MySQL if available, else SQLite), "mysql", or "sqlite"
    DB_BACKEND: str = "auto"
    DB_PATH: str = str(BASE_DIR / "data" / "resizescan.db")

    # MySQL settings (XAMPP local or Cloud MySQL like Aiven / TiDB / RDS)
    MYSQL_HOST: str = "127.0.0.1"
    MYSQL_PORT: int = 3306
    MYSQL_USER: str = "root"
    MYSQL_PASSWORD: str = ""
    MYSQL_DB: str = "resizescan"
    MYSQL_SSL_CA: str = ""

    # Future Payment, AI & Affiliate keys (keep in .env, never hardcode)
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    UPI_ID: str = "harikewal.kushwaha@okicici"
    UPI_NAME: str = "ResizeScan"
    GEMINI_API_KEY: str = ""
    AMAZON_PARTNER_TAG: str = ""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
