"""Role names are stored in roles.name. Public signup cannot grant staff access."""
from typing import Literal
from fastapi import HTTPException

PublicRole = Literal["farmer", "home_gardener", "agri_buyer"]
POLICY = {
    "garden": frozenset({"home_gardener"}),
    "buy": frozenset({"agri_buyer"}),
    "farm": frozenset({"farmer"}),
    "doctor": frozenset({"farmer", "home_gardener"}),
    "weather": frozenset({"farmer", "home_gardener"}),
    "admin": frozenset({"admin"}),
}

def check_access(user, feature):
    active = {link.role.name for link in (user.user_roles or []) if link.role}
    if not active.intersection(POLICY.get(feature, ())):
        raise HTTPException(status_code=403, detail="Your account type cannot access this feature.")
    return user
