import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    supabase_url: str
    supabase_publishable_key: str


def get_settings() -> Settings:
    url = os.getenv(
        "STUDIO_SUPABASE_URL",
        "http://127.0.0.1:54321",
    ).rstrip("/")

    key = os.getenv(
        "STUDIO_SUPABASE_PUBLISHABLE_KEY",
        "",
    ).strip()

    if not key:
        raise RuntimeError(
            "STUDIO_SUPABASE_PUBLISHABLE_KEY is not configured."
        )

    return Settings(
        supabase_url=url,
        supabase_publishable_key=key,
    )
