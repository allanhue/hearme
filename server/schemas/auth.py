import re

from pydantic import BaseModel, ConfigDict, EmailStr, field_validator, model_validator

AGE_BANDS = {"13-17", "18-24", "25-35"}
USERNAME_RE = re.compile(r"^[a-z0-9_]{3,20}$")


class RegisterIn(BaseModel):
    username: str
    email: EmailStr
    password: str
    age_band: str
    consent: bool
    guardian_consent: bool = False

    @field_validator("username")
    @classmethod
    def check_username(cls, v: str) -> str:
        v = v.strip().lower()
        if not USERNAME_RE.match(v):
            raise ValueError("Username must be 3-20 characters: letters, numbers or underscore")
        return v

    @field_validator("email")
    @classmethod
    def lower_email(cls, v: str) -> str:
        return v.lower()

    @field_validator("password")
    @classmethod
    def check_password(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v

    @field_validator("age_band")
    @classmethod
    def check_age_band(cls, v: str) -> str:
        if v not in AGE_BANDS:
            raise ValueError("Choose a valid age band")
        return v

    @model_validator(mode="after")
    def check_consent(self):
        if not self.consent:
            raise ValueError("Consent is required to create an account")
        if self.age_band == "13-17" and not self.guardian_consent:
            raise ValueError("Guardian consent is required for users under 18")
        return self


class LoginIn(BaseModel):
    identifier: str  # username or email
    password: str


class PasswordIn(BaseModel):
    password: str


class MeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    username: str
    role: str