from __future__ import annotations

from pathlib import Path
from typing import Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from . import models
from .room_loader import CommandDefinition, RoomDefinition
from .schemas import CommandEffects, CommandResponse


class CommandEngine:
    """Interprets commands deterministically using room definitions."""

    def __init__(self, rooms: Dict[str, RoomDefinition]):
        self.rooms = rooms

    def handle_command(
        self, room: models.Room, state: models.RoomState, command: str, user: models.User, db: Session
    ) -> CommandResponse:
        room_def = self.rooms.get(room.slug)
        if not room_def:
            return CommandResponse(stdout=None, stderr="Room definition not found.", effects=CommandEffects())

        command = command.strip()
        if not command:
            return CommandResponse(stdout="", stderr=None, effects=CommandEffects())

        # Room-specific command override first
        if command in room_def.commands:
            return self._run_room_command(room_def, state, command, db)

        tokens = command.split()
        verb = tokens[0]
        args = tokens[1:]

        if verb == "ls":
            return self._ls(room_def, state)
        if verb == "pwd":
            return CommandResponse(stdout=state.current_directory, stderr=None, effects=CommandEffects())
        if verb == "cd":
            return self._cd(state, args)
        if verb == "cat":
            return self._cat(room_def, state, args)
        if verb == "whoami":
            return CommandResponse(stdout=user.email, stderr=None, effects=CommandEffects())
        if verb == "env":
            return CommandResponse(stdout="APP_ENV=mocked\nSHELL=/bin/mocksh", stderr=None, effects=CommandEffects())
        if verb == "help":
            return CommandResponse(
                stdout="Available commands: ls, cd, cat, pwd, whoami, env, help, clear",
                stderr=None,
                effects=CommandEffects(),
            )
        if verb == "clear":
            return CommandResponse(stdout="", stderr=None, effects=CommandEffects())

        return CommandResponse(stdout=None, stderr="Command not found.", effects=CommandEffects())

    def _ls(self, room: RoomDefinition, state: models.RoomState) -> CommandResponse:
        files = []
        for path, meta in room.files.items():
            parent = Path(path).parent.as_posix() or "/"
            if parent == state.current_directory:
                files.append(Path(path).name)
        stdout = "\n".join(sorted(files))
        return CommandResponse(stdout=stdout, stderr=None, effects=CommandEffects())

    def _cd(self, state: models.RoomState, args: List[str]) -> CommandResponse:
        if not args:
            state.current_directory = "/"
            return CommandResponse(stdout="", stderr=None, effects=CommandEffects())
        target = args[0]
        if target == "..":
            parent = Path(state.current_directory).parent.as_posix() or "/"
            state.current_directory = parent
            return CommandResponse(stdout="", stderr=None, effects=CommandEffects())
        if not target.startswith("/"):
            target = str(Path(state.current_directory) / target)
        state.current_directory = Path(target).resolve().as_posix()
        return CommandResponse(stdout="", stderr=None, effects=CommandEffects())

    def _cat(self, room: RoomDefinition, state: models.RoomState, args: List[str]) -> CommandResponse:
        if not args:
            return CommandResponse(stdout=None, stderr="Usage: cat <file>", effects=CommandEffects())
        path = args[0]
        if not path.startswith("/"):
            path = str(Path(state.current_directory) / path)
        path = Path(path).resolve().as_posix()

        content = room.file_content(path, state.files())
        if content is None:
            return CommandResponse(stdout=None, stderr="File not found or locked.", effects=CommandEffects())
        return CommandResponse(stdout=content, stderr=None, effects=CommandEffects())

    def _run_room_command(
        self, room: RoomDefinition, state: models.RoomState, command: str, db: Session
    ) -> CommandResponse:
        cmd_def = room.commands[command]
        if not self._requirements_met(cmd_def, state):
            return CommandResponse(stdout=None, stderr="Action not available yet.", effects=CommandEffects())

        effects = CommandEffects()
        if cmd_def.reveals_files:
            unlocked = state.files() + cmd_def.reveals_files
            state.set_files(unlocked)
            effects.unlocked_files = list(sorted(set(cmd_def.reveals_files)))
        if cmd_def.reveals_flags:
            flags = state.flags() + cmd_def.reveals_flags
            new_flags = set(cmd_def.reveals_flags) - set(state.flags())
            state.set_flags(flags)
            effects.unlocked_flags = list(sorted(set(cmd_def.reveals_flags)))
            awarded = self._calculate_points(room, new_flags)
            if awarded:
                state.points += awarded
                effects.awarded_points = awarded
            # Mark completion when all flags are found
            if room.flags and all(f.id in flags or f.value in flags for f in room.flags):
                state.completed = True
        if cmd_def.hints:
            effects.hints = cmd_def.hints

        db.add(state)
        db.commit()
        db.refresh(state)

        effects.total_points = state.points
        return CommandResponse(stdout=cmd_def.output, stderr=cmd_def.error, effects=effects)

    def _requirements_met(self, cmd_def: CommandDefinition, state: models.RoomState) -> bool:
        if not cmd_def.requires:
            return True
        discovered = set(state.flags()) | set(state.files())
        return all(req in discovered for req in cmd_def.requires)

    def _calculate_points(self, room: RoomDefinition, new_flags: set[str]) -> int:
        if not new_flags:
            return 0
        total = 0
        for flag_def in room.flags:
            if flag_def.id in new_flags or (flag_def.value and flag_def.value in new_flags):
                total += flag_def.points
        return total
