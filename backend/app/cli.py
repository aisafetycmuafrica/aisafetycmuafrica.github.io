# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Administrative commands for initial account provisioning."""

import argparse
import getpass

from pydantic import TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.db import SessionLocal
from app.models.user import User
from app.schemas.auth import UserCreate
from app.services.auth import password_hasher


def create_admin(email: str, name: str) -> None:
    password = getpass.getpass("Password (at least 12 characters): ")
    confirmation = getpass.getpass("Confirm password: ")
    if password != confirmation:
        raise ValueError("Passwords do not match")
    data = TypeAdapter(UserCreate).validate_python(
        {"email": email, "full_name": name, "password": password, "role": "admin"}
    )
    with SessionLocal() as db:
        user = User(
            email=data.email.lower(),
            full_name=data.full_name.strip(),
            role=data.role,
            password_hash=password_hasher.hash(data.password),
        )
        db.add(user)
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            if (
                db.scalar(select(User.id).where(User.email == data.email.lower()))
                is not None
            ):
                raise ValueError("Email already exists") from exc
            raise
    print("Admin account created.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Manage CMS accounts")
    commands = parser.add_subparsers(dest="command", required=True)
    create = commands.add_parser("create-admin", help="Create an admin account")
    create.add_argument("--email", required=True)
    create.add_argument("--name", required=True)
    args = parser.parse_args()
    try:
        create_admin(args.email, args.name)
    except ValidationError as exc:
        messages = "; ".join(
            f"{'.'.join(str(part) for part in error['loc'])}: {error['msg']}"
            for error in exc.errors()
        )
        parser.exit(1, f"Could not create admin: {messages}\n")
    except ValueError as exc:
        parser.exit(1, f"Could not create admin: {exc}\n")


if __name__ == "__main__":
    main()
