"""Ask one suspect a question and get a structured reply.

Flow: knowledge.build_prompt() -> this file -> Gemini (via llm.py).
This file never decides game rules: it asks, then drops any fact ID the
model invented. Unlocks, grants, and saving claims happen in the
engine (core/rules.py + the calling graph/route), not here.
"""

from langchain_core.messages import HumanMessage, SystemMessage
from pydantic import BaseModel, Field

from agents.llm import get_structured_llm
from core.rules import accepted_fact_ids


class SuspectReply(BaseModel):
    """The only shape a suspect reply may have (IDs, not text — Rule 3)."""

    answer: str = Field(
        description=(
            "The suspect's reply, in character. HARD LIMIT: at most 2 "
            "sentences and at most 40 words. Answer the question asked "
            "and stop — do not narrate extra scenes or backstory."
        )
    )
    used_fact_ids: list[str] = Field(
        default_factory=list,
        description=(
            "IDs (like 'F7') from the facts block that you actually used "
            "in your answer. Use only IDs given to you; empty if none."
        ),
    )
    claims: list[str] = Field(
        default_factory=list,
        description=(
            "Every statement you make as fact, as short standalone "
            "sentences, so the engine can save them in your claims ledger. "
            "Include harmless details (food, mood) too."
        ),
    )


def ask_suspect(
    system_prompt: str,
    allowed_fact_ids: list[str],
    question: str,
) -> SuspectReply:
    """Send one detective question to the suspect; return a clean reply.

    Args:
        system_prompt: from core.knowledge.build_prompt — persona +
            this suspect's known+unlocked facts + their earlier claims.
            The detective's words appear inside it as conversation
            history, never as facts (RULES.md 19).
        allowed_fact_ids: the unlocked fact keys from build_prompt.
        question: the detective's free-text question for this turn.

    The reply's used_fact_ids are filtered to the allowed list, so an
    invented or locked ID can never be accepted downstream (RULES.md 22).
    Checking the answer TEXT itself is guardrails.py (Phase 3), later.
    """
    messages = [
        SystemMessage(content=system_prompt),
        HumanMessage(content=question),
    ]

    reply = get_structured_llm(SuspectReply).invoke(messages)

    return SuspectReply(
        answer=reply.answer,
        used_fact_ids=accepted_fact_ids(reply.used_fact_ids, set(allowed_fact_ids)),
        claims=reply.claims,
    )
