from __future__ import annotations

from datetime import datetime, timedelta
from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenPayload(BaseModel):
    sub: str
    exp: datetime


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)


class UserOut(BaseModel):
    id: int
    email: EmailStr
    created_at: datetime

    class Config:
        from_attributes = True


class FlagOut(BaseModel):
    id: int
    flag_value: str
    description: str
    points: int

    class Config:
        from_attributes = True


class RoomOut(BaseModel):
    id: int
    slug: str
    title: str
    description: str
    difficulty: str
    tags: str
    flags: List[FlagOut] = []

    class Config:
        from_attributes = True


class RoomStateOut(BaseModel):
    room_id: int
    current_directory: str
    discovered_files: List[str]
    discovered_flags: List[str]
    completed: bool
    points: int


class CommandRequest(BaseModel):
    command: str


class CommandEffects(BaseModel):
    unlocked_files: List[str] = []
    unlocked_flags: List[str] = []
    hints: List[str] = []
    awarded_points: int = 0
    total_points: int | None = None


class CommandResponse(BaseModel):
    stdout: Optional[str]
    stderr: Optional[str]
    effects: CommandEffects


class RoomProgress(BaseModel):
    room_slug: str
    room_title: str
    points: int
    completed: bool


class UserProgress(BaseModel):
    user_id: int
    email: EmailStr
    total_points: int
    rooms: List[RoomProgress]
