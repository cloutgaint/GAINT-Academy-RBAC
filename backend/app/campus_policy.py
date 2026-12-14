"""Campus-level restriction policy (Phase 07).

Campus-bound roles only ever see data for the campus in their active token
scope. A user assigned to several campuses switches scope (see tenancy.py)
instead of seeing all campuses at once. Guardians are scoped by student link,
not campus, because siblings may study on different campuses.
"""
CAMPUS_BOUND_ROLES = frozenset({"Teacher", "Student", "Campus Admin"})
INSTITUTION_WIDE_ROLES = frozenset({"Institution Admin", "Auditor", "Accounts", "HR"})
LINK_SCOPED_ROLES = frozenset({"Parent / Guardian"})


def campus_scope(user):
    """Campus code the user is restricted to, or None for institution-wide roles."""
    if user.role in CAMPUS_BOUND_ROLES:
        return user.campus_id
    return None
