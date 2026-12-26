import unittest
from types import SimpleNamespace as Obj
from pydantic import TypeAdapter, ValidationError
from fastapi import HTTPException
from app.core.roles import PublicRole, check_access

def person(*names):
    return Obj(user_roles=[Obj(role=Obj(name=name)) for name in names])

class TestRoles(unittest.TestCase):
    def test_public(self):
        role = TypeAdapter(PublicRole)
        for value in ('farmer', 'home_gardener', 'agri_buyer'):
            self.assertEqual(role.validate_python(value), value)
        for value in ('admin','agronomist','other',None):
            with self.assertRaises(ValidationError):
                role.validate_python(value)

    def test_matrix(self):
        for name,allowed in [('farmer', {'farm','doctor','weather'}),
                             ('home_gardener', {'doctor','weather'}),
                             ('agri_buyer', set()), ('admin', {'admin'}), ('unknown',set())]:
            user = person(name)
            for feature in ['farm','weather','doctor','admin','unknown']:
                if feature in allowed:
                    self.assertIs(check_access(user,feature), user)
                else:
                    with self.assertRaises(HTTPException) as err:
                        check_access(user,feature)
                    self.assertEqual(err.exception.status_code,403)

    def test_no_fallback(self):
        with self.assertRaises(HTTPException):
            check_access(person(), 'farm')
