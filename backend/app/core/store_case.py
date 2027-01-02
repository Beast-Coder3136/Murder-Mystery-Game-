"""Read case01.yaml (same folder) and store it in the database.

Run it from backend/ with:  python -m app.core.store_case
Re-running it replaces the case with the same slug (dev-friendly reseed).
"""

from pathlib import Path
import yaml
from sqlalchemy import select
from app.db.cases_models import Case, Evidence, EvidenceKind, Fact, MotiveOption, Solution, Suspect
from app.db.session import SessionLocal


# Same folder as this file, so the script works from any working directory.
DEFAULT_CASE_PATH = Path(__file__).with_name("case01.yaml")

def store_case(yaml_path: Path = DEFAULT_CASE_PATH) -> int:
    """Load one YAML case file into the DB. Returns the new case id."""
    data = yaml.safe_load(yaml_path.read_text(encoding="utf-8"))

    with SessionLocal() as session:
        # --- replace any previous copy of this case (same slug) ---
        existing = session.scalar(select(Case).where(Case.slug == data["slug"]))
        if existing is not None:
            session.delete(existing)  # cascades to suspects/evidence/facts/solution
            session.flush()           # slug is free again before we insert

        # --- the case row itself ---
        case = Case(
            slug=data["slug"],
            title=data['title'] ,
            victim=data["victim"],
            place=data["place"],
            time_window=data["time_window"],
            cause=data["cause"],
            cover_image=data['cover_image']
        )

        # --- motive options: YAML gives plain text list, DB needs keys ---
        case.motive_options = [
            MotiveOption(key=f"m{i}", text=text)
            for i, text in enumerate(data["motive_options"], start=1)
        ]

        # --- suspects: keyed dicts in YAML -> objects keyed by their key ---
        # (age / inner_state in YAML are skipped: no DB columns for them)
        suspect_by_key = {
            key: Suspect(
                key=key,
                name=info["name"],
                occupation=info["occupation"],
                relation=info["relation"],
                personality=info["personality"],
                cover_story=info["cover_story"],
                avatar_image=info['avatar_image']
            )
            for key, info in data["suspects"].items()
        }
        case.suspects = list(suspect_by_key.values())

        # --- evidence cards, remembered by key for facts/solution links ---
        evidence_by_key = {
            key: Evidence(
                key=key,
                description=info["description"],
                kind=EvidenceKind(info["kind"]),
                release_round=info.get("release_round"),  # earned cards: None
                is_key_clue=info.get("is_key_clue", False),
            )
            for key, info in data["evidence"].items()
        }
        case.evidence_items = list(evidence_by_key.values())

        # --- facts: resolve known_by / unlock / grants keys to objects ---
        case.facts = [
            Fact(
                key=fact["id"],
                text=fact["text"],
                suspects=[suspect_by_key[k] for k in fact["known_by"]],
                unlock_evidence=evidence_by_key.get(fact["unlock_evidence"]),
                grants_evidence=evidence_by_key.get(fact["grants_evidence"]),
            )
            for fact in data["facts"]
        ]

        # --- solution: killer/motive/key-evidence keys -> objects ---
        motive_option = next(
            (m for m in case.motive_options if m.text == data["solution"]["motive"]),
            None,
        )
        if motive_option is None:
            raise ValueError(f"Solution motive not in motive_options: {data['solution']['motive']!r}")

        case.solution = Solution(
            motive_option=motive_option,
            timeline=data["timeline"],  # replay-only, stored as-is (JSONB)
            killers=[suspect_by_key[data["solution"]["killer"]]],
            key_evidence=[evidence_by_key[k] for k in data["solution"]["key_evidence"]],
        )

        session.add(case)
        session.flush()  # assigns case.id and all surrogate FK ids
        case_id = case.id
        session.commit()

    print(
        f"Stored case {data['slug']!r} (id={case_id}): "
        f"{len(data['suspects'])} suspects, {len(data['evidence'])} evidence, "
        f"{len(data['facts'])} facts, solution saved."
    )
    return case_id


if __name__ == "__main__":
    store_case()