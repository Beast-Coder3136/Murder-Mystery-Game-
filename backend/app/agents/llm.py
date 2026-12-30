"""Single gateway to the Gemini LLM. ALL model calls go through here.

WHY one gateway: the model stays swappable (change GEMINI_MODEL in .env,
or edit only this file to change providers) and every agent shares one
cached client instead of constructing a new one per question.
"""

import os
from functools import lru_cache

from dotenv import load_dotenv
from langchain_google_genai import ChatGoogleGenerativeAI

load_dotenv()  # reads backend/.env: GOOGLE_API_KEY + GEMINI_MODEL

# Used only when GEMINI_MODEL is not set in .env. To swap models, change
# the env var — no code edit needed anywhere else in the project.
DEFAULT_MODEL = "gemini-2.5-flash"


@lru_cache(maxsize=1)
def get_chat_model() -> ChatGoogleGenerativeAI:
    """Return the shared Gemini chat model (created once, then cached).

    Reads GOOGLE_API_KEY from the environment automatically (langchain
    convention) — the key is never written in code. If it's missing,
    this raises a clear error HERE instead of failing mid-question.
    Temperature 0.5: less rambling than 0.7 while replies still vary.
    max_output_tokens caps the whole structured reply (answer + claims
    JSON): without it Gemini defaults to long, slow answers.
    """
    return ChatGoogleGenerativeAI(
        model=os.getenv("GEMINI_MODEL", DEFAULT_MODEL),
        temperature=0.5,
        max_output_tokens=220,
    )


def get_structured_llm(schema):
    """Same model, bound to a Pydantic output schema.

    Used by suspect.py with SuspectReply(answer, used_fact_ids, claims):
    the model must reply in exactly that shape, so agent code receives
    typed fields instead of parsing free text (IDs, not text — Rule 3).
    """
    return get_chat_model().with_structured_output(schema)
