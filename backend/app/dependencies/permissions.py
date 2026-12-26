from fastapi import Depends
from app.core.roles import check_access
from app.dependencies.auth import get_current_user

def require(feature):
    def guard(user=Depends(get_current_user)):
        return check_access(user, feature)
    return Depends(guard)
