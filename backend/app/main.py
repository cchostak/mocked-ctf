from __future__ import annotations

import uvicorn
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from . import auth, models
from .auth import get_current_user, get_db
from .command_engine import CommandEngine
from .database import Base, engine
from .room_loader import load_room_definitions
from .schemas import (
    CommandRequest,
    CommandResponse,
    RoomOut,
    RoomStateOut,
    Token,
    UserCreate,
    UserOut,
    UserProgress,
    RoomProgress,
)
from sqlalchemy import text
from sqlalchemy.exc import ProgrammingError, OperationalError

app = FastAPI(title="Mocked CTF Platform", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

rooms_cache = load_room_definitions()
engine_core = CommandEngine(rooms_cache)


@app.on_event("startup")
def startup_event():
    ensure_points_column()
    Base.metadata.create_all(bind=engine)
    seed_rooms()


def seed_rooms():
    with auth.SessionLocal() as db:
        for slug, room_def in rooms_cache.items():
            room = db.query(models.Room).filter(models.Room.slug == slug).first()
            if not room:
                room = models.Room(
                    slug=room_def.slug,
                    title=room_def.title,
                    description=room_def.description,
                    difficulty=room_def.difficulty,
                    tags=",".join(room_def.tags),
                )
                db.add(room)
                db.commit()
                db.refresh(room)
            else:
                room.title = room_def.title
                room.description = room_def.description
                room.difficulty = room_def.difficulty
                room.tags = ",".join(room_def.tags)
                db.add(room)
                db.commit()
                db.refresh(room)

            # Sync flags
            for flag_def in room_def.flags:
                flag = (
                    db.query(models.Flag)
                    .filter(models.Flag.room_id == room.id, models.Flag.description == flag_def.description)
                    .first()
                )
                if not flag:
                    flag = models.Flag(
                        room_id=room.id,
                        flag_value=flag_def.value or f"FLAG{{{flag_def.id}}}",
                        description=flag_def.description,
                        points=flag_def.points,
                    )
                    db.add(flag)
            db.commit()


@app.post("/auth/register", response_model=UserOut)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == user_in.email).first()
    if user:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
    try:
        password_hash = auth.get_password_hash(user_in.password)
    except Exception as exc:
        # Bcrypt rejects secrets >72 bytes; surface as 400 instead of 500.
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    user = models.User(email=user_in.email, password_hash=password_hash)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post("/auth/login", response_model=Token)
def login(user_in: UserCreate, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == user_in.email).first()
    if not user or not auth.verify_password(user_in.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    token = auth.create_access_token(subject=user.email)
    return Token(access_token=token)


def _get_room_or_404(db: Session, slug: str) -> models.Room:
    room = db.query(models.Room).filter(models.Room.slug == slug).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")
    return room


def _get_state(db: Session, user: models.User, room: models.Room) -> models.RoomState:
    try:
        state = (
            db.query(models.RoomState)
            .filter(models.RoomState.user_id == user.id, models.RoomState.room_id == room.id)
            .first()
        )
    except (ProgrammingError, OperationalError):
        db.rollback()
        ensure_points_column()
        db.rollback()
        state = (
            db.query(models.RoomState)
            .filter(models.RoomState.user_id == user.id, models.RoomState.room_id == room.id)
            .first()
        )
    if not state:
        state = models.RoomState(user_id=user.id, room_id=room.id)
        db.add(state)
        db.commit()
        db.refresh(state)
    return state


@app.get("/rooms", response_model=list[RoomOut])
def list_rooms(db: Session = Depends(get_db)):
    rooms = db.query(models.Room).all()
    return rooms


@app.get("/rooms/{slug}", response_model=RoomOut)
def get_room(slug: str, db: Session = Depends(get_db)):
    room = _get_room_or_404(db, slug)
    return room


@app.get("/rooms/{slug}/state", response_model=RoomStateOut)
def get_room_state(
    slug: str, user: models.User = Depends(get_current_user), db: Session = Depends(get_db)
):
    room = _get_room_or_404(db, slug)
    state = _get_state(db, user, room)
    return RoomStateOut(
        room_id=room.id,
        current_directory=state.current_directory,
        discovered_files=state.files(),
        discovered_flags=state.flags(),
        completed=state.completed,
        points=state.points,
    )


@app.post("/rooms/{slug}/command", response_model=CommandResponse)
def run_command(
    slug: str,
    payload: CommandRequest,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    room = _get_room_or_404(db, slug)
    state = _get_state(db, user, room)

    response = engine_core.handle_command(room, state, payload.command, user, db)
    db.add(state)
    db.commit()
    db.refresh(state)
    # attach latest total points in response
    response.effects.total_points = state.points
    return response


@app.post("/rooms/{slug}/reset")
def reset_room(slug: str, user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    room = _get_room_or_404(db, slug)
    state = _get_state(db, user, room)
    state.current_directory = "/"
    state.set_files([])
    state.set_flags([])
    state.completed = False
    state.points = 0
    db.add(state)
    db.commit()
    return {"status": "ok"}


@app.get("/users/me/progress", response_model=UserProgress)
def get_progress(user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    states = db.query(models.RoomState).filter(models.RoomState.user_id == user.id).all()
    room_map = {r.id: r for r in db.query(models.Room).all()}
    rooms_progress: list[RoomProgress] = []
    total_points = 0
    for state in states:
        room = room_map.get(state.room_id)
        if not room:
            continue
        rooms_progress.append(
            RoomProgress(
                room_slug=room.slug,
                room_title=room.title,
                points=state.points,
                completed=state.completed,
            )
        )
        total_points += state.points
    return UserProgress(user_id=user.id, email=user.email, total_points=total_points, rooms=rooms_progress)


def ensure_points_column():
    # Best-effort migration: add points column to room_states if missing.
    # Use explicit transaction to ensure DDL commits (esp. Postgres).
    with engine.begin() as conn:
        dialect = engine.dialect.name
        has_column = False
        try:
            if dialect == "sqlite":
                res = conn.exec_driver_sql("PRAGMA table_info(room_states);")
                has_column = any(row[1] == "points" for row in res.fetchall())
            else:
                res = conn.exec_driver_sql(
                    "SELECT column_name FROM information_schema.columns WHERE table_name='room_states' AND column_name='points';"
                )
                has_column = res.fetchone() is not None
        except Exception:
            has_column = False

        if not has_column:
            try:
                if dialect == "postgresql":
                    conn.exec_driver_sql("ALTER TABLE room_states ADD COLUMN IF NOT EXISTS points INTEGER DEFAULT 0;")
                else:
                    conn.exec_driver_sql("ALTER TABLE room_states ADD COLUMN points INTEGER DEFAULT 0;")
            except Exception:
                # If migration fails, continue startup without crashing.
                pass


@app.get("/health")
def health():
    return {"status": "ok"}


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
