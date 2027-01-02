"""Case content schema: the sealed game box, seeded from case01.yaml.

Contains ONLY static case data. Per-game state (games, messages,
claims...) lives in game_models.py and imports this file one-way.
"""

from __future__ import annotations

import enum

from sqlalchemy import (
    Boolean, CheckConstraint, Column, Enum, ForeignKey, Integer,
    String, Table, Text, UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.session import Base  # single Base, defined in session.py


def _enum_values(enum_cls: type[enum.Enum]) -> list[str]:
    """Store enum *values* ('earned') in Postgres, not member names."""
    return [member.value for member in enum_cls]


class EvidenceKind(str, enum.Enum):
    earned = "earned"    # unlocked only through play (Rule 5)
    routine = "routine"  # released at the END of release_round (Rule 5)


# ---------- many-to-many link tables (case content only) ----------
# THE permission table: build_prompt() asks "which facts does this
# suspect know?" — intersected with unlocks in core/knowledge.py.
suspect_facts = Table(
    "suspect_facts",
    Base.metadata,
    Column("suspect_id", ForeignKey("suspects.id", ondelete="CASCADE"), primary_key=True),
    Column("fact_id", ForeignKey("facts.id", ondelete="CASCADE"), primary_key=True),
)

# One row per killer: v1 has exactly one; a 2nd killer later is data,
# not a schema change (AGENT.md: killer_ids stored as a list).
solution_killers = Table(
    "solution_killers",
    Base.metadata,
    Column("case_id", ForeignKey("solutions.case_id", ondelete="CASCADE"), primary_key=True),
    Column("suspect_id", ForeignKey("suspects.id", ondelete="CASCADE"), primary_key=True),
)

# Key-clue evidence of the solution; scoring compares IDs against this.
solution_evidence = Table(
    "solution_evidence",
    Base.metadata,
    Column("case_id", ForeignKey("solutions.case_id", ondelete="CASCADE"), primary_key=True),
    Column("evidence_id", ForeignKey("evidence.id", ondelete="CASCADE"), primary_key=True),
)


class Case(Base):
    __tablename__ = "cases"

    id: Mapped[int] = mapped_column(primary_key=True)
    title : Mapped[str] = mapped_column(String(100) , nullable=False)
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)  # "case01"
    victim: Mapped[str] = mapped_column(Text, nullable=False)
    place: Mapped[str] = mapped_column(Text, nullable=False)
    time_window: Mapped[str] = mapped_column(String(80), nullable=False)  # fuzzy: "9-10pm"
    cause: Mapped[str] = mapped_column(String(120), nullable=False)
    cover_image: Mapped[str | None] = mapped_column(String(500), nullable=True)
    

    motive_options: Mapped[list["MotiveOption"]] = relationship(
        back_populates="case", cascade="all, delete-orphan"
    )
    suspects: Mapped[list["Suspect"]] = relationship(
        back_populates="case", cascade="all, delete-orphan"
    )
    evidence_items: Mapped[list["Evidence"]] = relationship(
        back_populates="case", cascade="all, delete-orphan"
    )
    facts: Mapped[list["Fact"]] = relationship(
        back_populates="case", cascade="all, delete-orphan"
    )
    solution: Mapped["Solution"] = relationship(
        back_populates="case", uselist=False, cascade="all, delete-orphan"
    )


class MotiveOption(Base):
    __tablename__ = "motive_options"
    __table_args__ = (UniqueConstraint("case_id", "key"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    case_id: Mapped[int] = mapped_column(
        ForeignKey("cases.id", ondelete="CASCADE"), nullable=False
    )
    key: Mapped[str] = mapped_column(String(40), nullable=False)  # "m1", assigned by loader
    text: Mapped[str] = mapped_column(Text, nullable=False)

    case: Mapped["Case"] = relationship(back_populates="motive_options")
    solution: Mapped["Solution | None"] = relationship(
        back_populates="motive_option", uselist=False
    )


class Suspect(Base):
    __tablename__ = "suspects"
    __table_args__ = (UniqueConstraint("case_id", "key"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    case_id: Mapped[int] = mapped_column(
        ForeignKey("cases.id", ondelete="CASCADE"), nullable=False
    )
    key: Mapped[str] = mapped_column(String(40), nullable=False)  # YAML key, e.g. "raj"
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    occupation: Mapped[str] = mapped_column(String(80), nullable=False)
    relation: Mapped[str] = mapped_column(String(120), nullable=False)  # link to victim (public)
    personality: Mapped[str] = mapped_column(Text, nullable=False)  # speech style, own prompt only
    cover_story: Mapped[str] = mapped_column(Text, nullable=False)
    avatar_image: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # No inner_state column: private secrets live ONLY in facts, gated
    # by suspect_facts + unlocks. A text blob here would bypass Rule 1.

    case: Mapped["Case"] = relationship(back_populates="suspects")
    facts: Mapped[list["Fact"]] = relationship(
        secondary=suspect_facts, back_populates="suspects"
    )
    solution_links: Mapped[list["Solution"]] = relationship(
        secondary=solution_killers, back_populates="killers"
    )


class Evidence(Base):
    __tablename__ = "evidence"
    __table_args__ = (
        UniqueConstraint("case_id", "key"),
        # Rule 5 in the DB: routine cards arrive at the END of round
        # 1..3; earned cards never carry a release round.
        CheckConstraint(
            "(kind = 'routine' AND release_round BETWEEN 1 AND 3) OR "
            "(kind = 'earned' AND release_round IS NULL)",
            name="ck_evidence_release_round",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    case_id: Mapped[int] = mapped_column(
        ForeignKey("cases.id", ondelete="CASCADE"), nullable=False
    )
    key: Mapped[str] = mapped_column(String(20), nullable=False)  # "E1"
    description: Mapped[str] = mapped_column(Text, nullable=False)
    kind: Mapped[EvidenceKind] = mapped_column(
        Enum(EvidenceKind, name="evidence_kind", values_callable=_enum_values),
        nullable=False,
    )
    release_round: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_key_clue: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    case: Mapped["Case"] = relationship(back_populates="evidence_items")
    solution_links: Mapped[list["Solution"]] = relationship(
        secondary=solution_evidence, back_populates="key_evidence"
    )


class Fact(Base):
    __tablename__ = "facts"
    __table_args__ = (UniqueConstraint("case_id", "key"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    case_id: Mapped[int] = mapped_column(
        ForeignKey("cases.id", ondelete="CASCADE"), nullable=False
    )
    key: Mapped[str] = mapped_column(String(20), nullable=False)  # "F7"
    text: Mapped[str] = mapped_column(Text, nullable=False)
    # Phase 6 (RAG): embedding column added in its own migration once
    # the embedding model/dimension is chosen — not hardcoded now.
    # Link 1: detective must PLAY this card on this suspect first.
    unlock_evidence_id: Mapped[int | None] = mapped_column(
        ForeignKey("evidence.id", ondelete="CASCADE"), nullable=True
    )
    # Link 2: revealing this fact GRANTS this card to the detective.
    grants_evidence_id: Mapped[int | None] = mapped_column(
        ForeignKey("evidence.id", ondelete="CASCADE"), nullable=True
    )

    case: Mapped["Case"] = relationship(back_populates="facts")
    suspects: Mapped[list["Suspect"]] = relationship(
        secondary=suspect_facts, back_populates="facts"
    )
    # Two FKs to the same table: each relationship names its own FK.
    unlock_evidence: Mapped["Evidence | None"] = relationship(
        foreign_keys=[unlock_evidence_id]
    )
    grants_evidence: Mapped["Evidence | None"] = relationship(
        foreign_keys=[grants_evidence_id]
    )


class Solution(Base):
    """Answer key, kept apart so prompt/public-DTO code never touches it.
    Timeline lives here too because it is replay-only secret data."""

    __tablename__ = "solutions"

    case_id: Mapped[int] = mapped_column(
        ForeignKey("cases.id", ondelete="CASCADE"), primary_key=True
    )
    motive_id: Mapped[int] = mapped_column(ForeignKey("motive_options.id"), nullable=False)
    timeline: Mapped[list] = mapped_column(JSONB, nullable=False)
    # [{"time": "8:45", "event": "..."}] — Truth Replay only, never prompted.

    case: Mapped["Case"] = relationship(back_populates="solution")
    motive_option: Mapped["MotiveOption"] = relationship(back_populates="solution")
    killers: Mapped[list["Suspect"]] = relationship(
        secondary=solution_killers, back_populates="solution_links"
    )
    key_evidence: Mapped[list["Evidence"]] = relationship(
        secondary=solution_evidence, back_populates="solution_links"
    )
