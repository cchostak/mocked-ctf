from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional

import yaml


ROOMS_PATH = Path(__file__).resolve().parent.parent / "rooms"


@dataclass
class FileEntry:
    path: str
    content: str
    locked: bool = False
    hint: Optional[str] = None


@dataclass
class CommandDefinition:
    name: str
    output: Optional[str] = None
    error: Optional[str] = None
    requires: List[str] = field(default_factory=list)
    reveals_flags: List[str] = field(default_factory=list)
    reveals_files: List[str] = field(default_factory=list)
    hints: List[str] = field(default_factory=list)


@dataclass
class FlagDefinition:
    id: str
    description: str = ""
    points: int = 10
    value: Optional[str] = None


@dataclass
class RoomDefinition:
    slug: str
    title: str
    description: str
    difficulty: str = "easy"
    tags: List[str] = field(default_factory=list)
    files: Dict[str, FileEntry] = field(default_factory=dict)
    commands: Dict[str, CommandDefinition] = field(default_factory=dict)
    flags: List[FlagDefinition] = field(default_factory=list)

    def visible_files(self, discovered_files: List[str]) -> List[str]:
        # Return file names; locked files remain visible but cannot be opened until unlocked.
        return [Path(path).name for path in self.files.keys()]

    def file_content(self, path: str, discovered_files: List[str]) -> Optional[str]:
        normalized = str(Path(path))
        if not normalized.startswith("/"):
            normalized = f"/{normalized}"
        meta = self.files.get(normalized)
        if not meta:
            return None
        if meta.locked and normalized not in discovered_files:
            return None
        return meta.content


def _build_file_index(node: dict, base: Path, files: Dict[str, FileEntry]) -> None:
    """Recursively flatten filesystem definitions into path -> FileEntry."""
    for file_def in node.get("files", []) or []:
        file_path = str((base / file_def["name"]).resolve().as_posix())
        # strip drive prefix if any to keep paths short
        if file_path.startswith(str(Path("/").resolve().as_posix())):
            file_path = file_path[len(str(Path("/").resolve().as_posix())) :]
            if not file_path.startswith("/"):
                file_path = "/" + file_path
        files[file_path] = FileEntry(
            path=file_path,
            content=file_def.get("content", ""),
            locked=file_def.get("locked", False),
            hint=file_def.get("hint"),
        )
    for dirname, child in (node.get("dirs") or {}).items():
        _build_file_index(child, base / dirname, files)


def _load_room_from_file(path: Path) -> RoomDefinition:
    data = yaml.safe_load(path.read_text())
    files: Dict[str, FileEntry] = {}
    filesystem = data.get("filesystem") or {}
    _build_file_index(filesystem.get("/") or {}, Path("/"), files)

    commands: Dict[str, CommandDefinition] = {}
    for name, definition in (data.get("commands") or {}).items():
        commands[name] = CommandDefinition(
            name=name,
            output=_list_to_multiline(definition.get("output")),
            error=definition.get("error"),
            requires=definition.get("requires", []),
            reveals_flags=_collect_reveals(definition, "flag"),
            reveals_files=_collect_reveals(definition, "file"),
            hints=definition.get("hints", []),
        )

    flags = []
    for flag in data.get("flags") or []:
        flags.append(
            FlagDefinition(
                id=flag.get("id") or flag.get("flag_value") or "flag",
                description=flag.get("description", ""),
                points=flag.get("points", 10),
                value=flag.get("flag_value"),
            )
        )

    return RoomDefinition(
        slug=data["id"],
        title=data["title"],
        description=data.get("description", ""),
        difficulty=data.get("difficulty", "easy"),
        tags=data.get("tags", []),
        files=files,
        commands=commands,
        flags=flags,
    )


def _list_to_multiline(value) -> Optional[str]:
    if value is None:
        return None
    if isinstance(value, list):
        return "\n".join(str(v) for v in value)
    return str(value)


def _collect_reveals(definition: dict, key: str) -> List[str]:
    reveals = []
    for item in definition.get("reveals", []) or []:
        if key in item:
            reveals.append(item[key])
    return reveals


def load_room_definitions() -> Dict[str, RoomDefinition]:
    rooms: Dict[str, RoomDefinition] = {}
    if not ROOMS_PATH.exists():
        return rooms
    for path in ROOMS_PATH.glob("*.yaml"):
        room = _load_room_from_file(path)
        rooms[room.slug] = room
    return rooms
