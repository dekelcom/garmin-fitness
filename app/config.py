from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Garmin Connect credentials. For accounts with MFA enabled, leave these
    # empty and create a token store first with `python -m app.garmin_login`.
    garmin_email: str | None = None
    garmin_password: str | None = None
    garmin_token_store: str = str(BASE_DIR / ".garmin_tokens")

    # Anthropic
    anthropic_api_key: str | None = None
    claude_model: str = "claude-opus-4-7"

    # Storage / sync
    database_path: str = str(BASE_DIR / "garmin_health.db")
    sync_days: int = 28

    @property
    def garmin_configured(self) -> bool:
        token_file = (
            Path(self.garmin_token_store).expanduser() / "garmin_tokens.json"
        )
        return bool(self.garmin_email and self.garmin_password) or token_file.exists()

    @property
    def coach_configured(self) -> bool:
        return bool(self.anthropic_api_key)


settings = Settings()
