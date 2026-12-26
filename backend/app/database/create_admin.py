"""Optional local CLI for a NEW staff account. Never promotes an existing account."""
from getpass import getpass
from pydantic import EmailStr, TypeAdapter
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from app.core.security import normalize_phone, validate_password_strength, hash_password
from app.database.connection import SessionLocal
from app.models.auth import User, Role, UserRole
from app.models.operations import UserPreference
from app.services.notification_service import record_audit_log

def main():
    name = input("Full name: ").strip()
    if not 2 <= len(name) <= 120:
        raise ValueError("Name must be 2–120 characters.")
    email = TypeAdapter(EmailStr).validate_python(input("New admin email: ").strip()).lower()
    phone = normalize_phone(input("New admin phone: "))
    password = getpass("New password: ")
    validate_password_strength(password)
    if len(password)>128 or password != getpass("Repeat password: "):
        raise ValueError("Passwords must match and be at most 128 characters.")
    with SessionLocal.begin() as db:
        role = db.scalar(select(Role).where(Role.name == "admin"))
        if role is None:
            raise ValueError("Run python -m app.database.seed first.")
        user = User(full_name=name, email=email, phone=phone, password_hash=hash_password(password),
                    is_verified=True, is_active=True, preferred_language="en")
        db.add(user)
        db.flush()
        db.add(UserRole(user_id=user.id, role_id=role.id))
        db.add(UserPreference(user_id=user.id, language="en", area_unit="acres"))
        record_audit_log(db, action="admin.created_local", user_id=user.id,
                         entity_type="user", entity_id=str(user.id), details={"role":"admin"})
    print("New admin created. Sign in through the regular login screen.")

if __name__ == "__main__":
    try:
        main()
    except IntegrityError:
        raise SystemExit("Account not created. Check for an existing email or phone.")
    except ValueError as exc:
        raise SystemExit(str(exc))
