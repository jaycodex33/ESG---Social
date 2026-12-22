"""Idempotent database seeding: default modules + demo user."""
from __future__ import annotations

from sqlalchemy.orm import Session

from .auth import hash_password
from .models import Module, User

DEFAULT_MODULES = [
    ("employeeDetails", "Employee Details", "EMP", "Employee master data & directory", "EMP.D"),
    ("employeeWelfare", "Employee Welfare", "EWF", "Welfare programs, leave & benefits", "EMP.W"),
    ("safety", "Safety & Observations", "SAF", "BBO, near-miss & incident reports", "SAF.O"),
    ("bbo", "Behavior Based Observation (BBO)", "BBO", "AI vision-analyzed safety observation reports", "BBO.AI"),
    ("sustainability", "Sustainability", "SUS", "ESG sustainability metrics & initiatives", "SUS.E"),
    ("posh", "POSH (Grievance)", "POSH", "Prevention of Sexual Harassment grievances", "POSH.G"),
]

DEMO_USER = {
    "email": "demo@sustain360.local",
    "full_name": "Demo User",
    "password": "demo1234",
    "company": "SUSTAIN 360 Demo",
    "role": "admin",
    "sector": "manufacturing",
}


def seed_all(session_factory) -> None:
    db: Session = session_factory()
    try:
        for module_id, name, short, subtitle, badge in DEFAULT_MODULES:
            exists = db.query(Module).filter(Module.module_id == module_id).first()
            if not exists:
                db.add(
                    Module(
                        module_id=module_id,
                        name=name,
                        short_name=short,
                        subtitle=subtitle,
                        badge_label=badge,
                        pillar="social",
                    )
                )
        db.commit()

        demo = db.query(User).filter(User.email == DEMO_USER["email"]).first()
        if not demo:
            db.add(
                User(
                    email=DEMO_USER["email"],
                    full_name=DEMO_USER["full_name"],
                    password_hash=hash_password(DEMO_USER["password"]),
                    company=DEMO_USER["company"],
                    role=DEMO_USER["role"],
                    sector=DEMO_USER["sector"],
                )
            )
            db.commit()
    finally:
        db.close()
