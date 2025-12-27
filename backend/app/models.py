from __future__ import annotations

import json
from datetime import datetime
from typing import List

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    room_states: Mapped[List["RoomState"]] = relationship("RoomState", back_populates="user")


class Room(Base):
    __tablename__ = "rooms"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    difficulty: Mapped[str] = mapped_column(String(50), default="easy")
    tags: Mapped[str] = mapped_column(String(255), default="")

    flags: Mapped[List["Flag"]] = relationship(
        "Flag", back_populates="room", cascade="all, delete-orphan", lazy="joined"
    )
    states: Mapped[List["RoomState"]] = relationship("RoomState", back_populates="room")


class RoomState(Base):
    __tablename__ = "room_states"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id"), nullable=False)
    current_directory: Mapped[str] = mapped_column(String(255), default="/")
    discovered_files: Mapped[str] = mapped_column(Text, default="[]")
    discovered_flags: Mapped[str] = mapped_column(Text, default="[]")
    completed: Mapped[bool] = mapped_column(Boolean, default=False)
    points: Mapped[int] = mapped_column(Integer, default=0)

    user: Mapped["User"] = relationship("User", back_populates="room_states")
    room: Mapped["Room"] = relationship("Room", back_populates="states")

    def files(self) -> List[str]:
        return json.loads(self.discovered_files or "[]")

    def flags(self) -> List[str]:
        return json.loads(self.discovered_flags or "[]")

    def set_files(self, files: List[str]) -> None:
        self.discovered_files = json.dumps(sorted(set(files)))

    def set_flags(self, flags: List[str]) -> None:
        self.discovered_flags = json.dumps(sorted(set(flags)))


class Flag(Base):
    __tablename__ = "flags"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id"), nullable=False)
    flag_value: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    points: Mapped[int] = mapped_column(Integer, default=10)

    room: Mapped["Room"] = relationship("Room", back_populates="flags")
