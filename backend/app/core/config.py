from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: str = "development"
    leaf_candidate_archive: str | None = None
    app_name: str = "AeroGreen Smart Agriculture API"
    api_v1_prefix: str = "/api/v1"

    database_url: str = "postgresql+psycopg://postgres@localhost:5432/aerogreen"

    jwt_secret_key: str = "change-me-in-production-aerogreen-secret-key"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 14

    require_otp_verification: bool = False
    dev_otp_console_enabled: bool = True
    otp_expire_minutes: int = 10
    otp_max_attempts: int = 5
    otp_resend_cooldown_seconds: int = 60

    login_max_attempts: int = 5
    login_lockout_minutes: int = 15
    password_reset_expire_minutes: int = 15

    cors_origins: str = "http://localhost:8081,http://10.0.2.2:8081,http://127.0.0.1:8081"

    external_providers_enabled: bool = True
    external_http_timeout_seconds: float = 8.0
    open_meteo_weather_url: str = "https://api.open-meteo.com/v1/forecast"
    open_meteo_elevation_url: str = "https://api.open-meteo.com/v1/elevation"
    soilgrids_api_url: str = "https://rest.isric.org/soilgrids/v2.0/properties/query"
    overpass_api_url: str = "https://overpass-api.de/api/interpreter"
    nominatim_api_url: str = "https://nominatim.openstreetmap.org/search"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"

    @property
    def allow_dev_otp(self) -> bool:
        # Development-only OTP console delivery is strictly disabled in production.
        return self.dev_otp_console_enabled and not self.is_production

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
