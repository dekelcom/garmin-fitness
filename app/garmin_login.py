"""Interactive one-time Garmin login for MFA-enabled accounts.

Run once:  python -m app.garmin_login

Prompts for email/password (or reuses GARMIN_EMAIL/GARMIN_PASSWORD), handles
the MFA code, and writes a reusable token store to GARMIN_TOKEN_STORE so the
web app can sync without interactive input.
"""

from __future__ import annotations

import getpass
import sys
from pathlib import Path

from .config import settings


def main() -> int:
    try:
        from garminconnect import Garmin
    except ImportError:
        print("garminconnect is not installed. Run: pip install -r requirements.txt")
        return 1

    email = settings.garmin_email or input("Garmin email: ").strip()
    password = settings.garmin_password or getpass.getpass("Garmin password: ")

    client = Garmin(email=email, password=password, return_on_mfa=True)
    result1, result2 = client.login()

    if result1 == "needs_mfa":
        mfa_code = input("MFA code (from email/authenticator): ").strip()
        client.resume_login(result2, mfa_code)

    token_dir = Path(settings.garmin_token_store).expanduser()
    client.client.dump(str(token_dir))

    print(f"Token store saved to {token_dir}")
    print("You can now sync from the web app without entering credentials.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
