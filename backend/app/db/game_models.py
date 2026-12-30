"""Per-game schema: state created fresh for every playthrough.

Contains ONLY mutable game state (games, hands, messages, claims,
accusations). Case content lives in cases_models.py and is imported
here one-way (games -> cases); cases_models never imports this file,
so there are no circular imports and prompt-building code that reads
case content cannot accidentally wander into game state (or vice versa).
"""

from __future__ import annotations

import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    CheckConstraint, Column, DateTime, Enum, ForeignKey, Index,
    Integer, String, Table, Text, func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.cases_models import (  # noqa: F401  (imported so mappers register)
    Case, Evidence, Fact, MotiveOption, Suspect,
)
from db.session import Base


def _enum_values(enum_cls: type[enum.Enum]) -> list[str]:
    """Store enum *values* ('in_progress') in Postgres, not member names."""
    return [member.value for member in enum_cls]


class Difficulty(str, enum.Enum):
    easy = "easy"  # fewer suspects, more questions per round
    hard = "hard"  # more suspects, fewer questions per round
    noraml = "normal"


class GameStatus(str, enum.Enum):
    in_progress = "in_progress"
    accusation = "accusation" 
    finished = "finished"


class SuspectStatus(str, enum.Enum):
    active = "active"
    discarded = "discarded"  # still accusable; just no longer questioned


class MessageRole(str, enum.Enum):
    detective = "detective"
    suspect = "suspect"
    system = "system"  # e.g. captain's nudge; suspect_id is NULL then


# ---------- many-to-many link tables (per-game only) ----------
# Facts revealed in a given answer: only IDs the engine validated from
# SuspectReply.used_fact_ids are written here (Rule 3), for replay/evals.
message_facts = Table(
    "message_facts",
    Base.metadata,
    Column("message_id", ForeignKey("messages.id", ondelete="CASCADE"), primary_key=True),
    Column("fact_id", ForeignKey("facts.id", ondelete="CASCADE"), primary_key=True),
)

# The evidence cards cited in the final accusation. "Exactly 2" is
# validated by the scoring engine in the same transaction; a join
# table cannot express a row-count constraint.
accusation_evidence = Table(
    "accusation_evidence",
    Base.metadata,
    Column("accusation_id", ForeignKey("accusations.id", ondelete="CASCADE"), primary_key=True),
    Column("evidence_id", ForeignKey("evidence.id"), primary_key=True),
)


class Game(Base):
    __tablename__ = "games"
    __table_args__ = (
        CheckConstraint("questions_per_round > 0", name="ck_game_questions_per_round"),
        CheckConstraint("current_round BETWEEN 1 AND 3", name="ck_game_current_round"),
    )

    # UUID: appears in URLs and is the LangGraph thread_id — not guessable.
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    case_id: Mapped[int] = mapped_column(
        ForeignKey("cases.id"), nullable=False, index=True
    )
    difficulty: Mapped[Difficulty] = mapped_column(
        Enum(Difficulty, name="game_difficulty", values_callable=_enum_values),
        nullable=False,
        default=Difficulty.easy
    )
    # Limit snapshotted at creation so later tuning can't break old
    # games. Questions LEFT is still derived (count of detective
    # messages this round) — no counter column, per AGENT.md.
    questions_per_round: Mapped[int] = mapped_column(Integer, nullable=False, default=8)
    status: Mapped[GameStatus] = mapped_column(
        Enum(GameStatus, name="game_status", values_callable=_enum_values),
        nullable=False,
        default=GameStatus.in_progress,
    )
    current_round: Mapped[int]  = mapped_column(Integer, nullable=False, default=1)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    ended_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # One-way only: cases_models.Case deliberately has no `games`
    # back-reference, keeping case content free of game-state knowledge.
    case: Mapped["Case"] = relationship()
    game_suspects: Mapped[list["GameSuspect"]] = relationship(
        back_populates="game", cascade="all, delete-orphan"
    )
    game_evidence: Mapped[list["GameEvidence"]] = relationship(
        back_populates="game", cascade="all, delete-orphan"
    )
    messages: Mapped[list["Message"]] = relationship(
        back_populates="game", cascade="all, delete-orphan"
    )
    claims: Mapped[list["Claim"]] = relationship(
        back_populates="game", cascade="all, delete-orphan"
    )
    accusation: Mapped["Accusation | None"] = relationship(
        back_populates="game", uselist=False, cascade="all, delete-orphan"
    )


class GameSuspect(Base):
    __tablename__ = "game_suspects"
    __table_args__ = (
        # Discarded iff discarded_in_round is set (1..3).
        CheckConstraint(
            "(status = 'discarded' AND discarded_in_round BETWEEN 1 AND 3) OR "
            "(status = 'active' AND discarded_in_round IS NULL)",
            name="ck_game_suspect_discarded",
        ),
    )

    game_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("games.id", ondelete="CASCADE"), primary_key=True
    )
    suspect_id: Mapped[int] = mapped_column(
        ForeignKey("suspects.id"), primary_key=True
    )
    status: Mapped[SuspectStatus] = mapped_column(
        Enum(SuspectStatus, name="suspect_status", values_callable=_enum_values),
        nullable=False,
        default=SuspectStatus.active,
    )
    discarded_in_round: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # No suspicion/notes columns: AGENT.md makes the meter and the card
    # back frontend features, not persisted backend state.

    game: Mapped["Game"] = relationship(back_populates="game_suspects")
    suspect: Mapped["Suspect"] = relationship()  # one-way (see Game.case)


class GameEvidence(Base):
    """The detective's hand: one row per card unlocked in this game."""

    __tablename__ = "game_evidence"
    __table_args__ = (
        CheckConstraint(
            "unlocked_in_round BETWEEN 0 AND 3", name="ck_game_evidence_round"
        ),
    )

    game_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("games.id", ondelete="CASCADE"), primary_key=True
    )
    evidence_id: Mapped[int] = mapped_column(
        ForeignKey("evidence.id"), primary_key=True
    )
    # Round the card entered the hand. 0 = starting hand dealt at
    # briefing, before round 1; the loader must use one convention
    # consistently (schema permits 0..3).
    unlocked_in_round: Mapped[int] = mapped_column(Integer, nullable=False)
    # NULL = starting or routine card; the granting fact otherwise.
    unlocked_by_fact_id: Mapped[int | None] = mapped_column(
        ForeignKey("facts.id"), nullable=True
    )

    game: Mapped["Game"] = relationship(back_populates="game_evidence")
    evidence: Mapped["Evidence"] = relationship()  # one-way (see Game.case)
    unlocked_by_fact: Mapped["Fact | None"] = relationship(
        foreign_keys=[unlocked_by_fact_id]
    )


class Message(Base):
    """One chat turn. Questions left = count(role='detective') this
    round, so there is deliberately no counter column anywhere."""

    __tablename__ = "messages"
    __table_args__ = (
        Index("ix_messages_game_suspect_round", "game_id", "suspect_id", "round_no"),
        CheckConstraint("round_no BETWEEN 1 AND 3", name="ck_message_round"),
        # System messages (captain's nudge) have no suspect; chat turns do.
        CheckConstraint(
            "(role = 'system' AND suspect_id IS NULL) OR "
            "(role <> 'system' AND suspect_id IS NOT NULL)",
            name="ck_message_system_suspect",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    game_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("games.id", ondelete="CASCADE"), nullable=False
    )
    suspect_id: Mapped[int | None] = mapped_column(
        ForeignKey("suspects.id"), nullable=True
    )
    round_no: Mapped[int] = mapped_column(Integer, nullable=False)
    role: Mapped[MessageRole] = mapped_column(
        Enum(MessageRole, name="message_role", values_callable=_enum_values),
        nullable=False,
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    # Card dragged onto the suspect with this question. This row is
    # what makes facts with unlock_evidence_id = this card "unlocked"
    # for that suspect from now on (derived — no unlock table needed).
    presented_evidence_id: Mapped[int | None] = mapped_column(
        ForeignKey("evidence.id"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    game: Mapped["Game"] = relationship(back_populates="messages")
    suspect: Mapped["Suspect | None"] = relationship()  # one-way
    presented_evidence: Mapped["Evidence | None"] = relationship(
        foreign_keys=[presented_evidence_id]
    )
    claims: Mapped[list["Claim"]] = relationship(
        back_populates="message", cascade="all, delete-orphan"
    )
    revealed_facts: Mapped[list["Fact"]] = relationship(secondary=message_facts)


class Claim(Base):
    """Short statements extracted from answers; persisted per game and
    fed back as 'You said earlier: ...' so suspects stay consistent."""

    __tablename__ = "claims"
    __table_args__ = (Index("ix_claims_game_suspect", "game_id", "suspect_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    game_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("games.id", ondelete="CASCADE"), nullable=False
    )
    suspect_id: Mapped[int] = mapped_column(
        ForeignKey("suspects.id"), nullable=False
    )
    message_id: Mapped[int] = mapped_column(
        ForeignKey("messages.id", ondelete="CASCADE"), nullable=False
    )
    text: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    game: Mapped["Game"] = relationship(back_populates="claims")
    suspect: Mapped["Suspect"] = relationship()  # one-way
    message: Mapped["Message"] = relationship(back_populates="claims")


class Accusation(Base):
    """Final pick + score. Exactly-2-evidence is enforced by the
    scoring engine in the same transaction (see accusation_evidence)."""

    __tablename__ = "accusations"

    id: Mapped[int] = mapped_column(primary_key=True)
    game_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("games.id", ondelete="CASCADE"), nullable=False, unique=True
    )  # unique: one final accusation per game in v1
    killer_suspect_id: Mapped[int] = mapped_column(
        ForeignKey("suspects.id"), nullable=False
    )
    motive_id: Mapped[int] = mapped_column(
        ForeignKey("motive_options.id"), nullable=False
    )
    score: Mapped[int] = mapped_column(Integer, nullable=False)
    # No label column: any verdict label is derived from score when the
    # scoring engine builds the response, so it can never drift.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    game: Mapped["Game"] = relationship(back_populates="accusation")
    killer: Mapped["Suspect"] = relationship()  # one-way
    motive_option: Mapped["MotiveOption"] = relationship()  # one-way
    evidence: Mapped[list["Evidence"]] = relationship(secondary=accusation_evidence)
