"""Wire the nodes into the LangGraph graph and compile it.

Shape (one invocation per HTTP request; checkpoint resumes between):
  START --route_by_phase--> setup ─────────────────────► END
                          -> interrogate -> persist_reply -> END
                          -> discard ── suspect set ───► END (more discards later)
                          -> discard ── suspect None ──► end_round -> END
                          -> accuse ────────────────────► END
                          -> finished ──────────────────► END
"""

from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph

from graph.nodes import (
    accuse_node,
    discard_node,
    end_round_node,
    interrogate_node,
    persist_reply_node,
    route_after_discard,
    route_by_phase,
    setup_node,
)
from graph.state import GameState


def build_graph(checkpointer=None):
    """Build and compile the game graph.

    Args:
        checkpointer: where LangGraph saves state between requests,
            keyed by thread_id (= game_id). Defaults to MemorySaver
            (dev only — state is lost on restart). Phase 4 will pass
            PostgresSaver here; the wiring below doesn't change.
    """
    builder = StateGraph(GameState)

    # --- nodes ---
    builder.add_node("setup", setup_node)
    builder.add_node("interrogate", interrogate_node)
    builder.add_node("persist_reply", persist_reply_node)
    builder.add_node("discard", discard_node)
    builder.add_node("end_round", end_round_node)
    builder.add_node("accuse", accuse_node)

    # --- edges: entry dispatch on the checkpointed phase ---
    builder.add_conditional_edges(
        START,
        route_by_phase,
        {
            "setup": "setup",
            "interrogate": "interrogate",
            "discard": "discard",
            "accuse": "accuse",
            "end": END,
        },
    )

    # --- edges inside one request ---
    builder.add_edge("setup", END)
    builder.add_edge("interrogate", "persist_reply")
    builder.add_edge("persist_reply", END)

    # Discard just happened (suspect_id set) -> END, stay in end_round
    # for the next discard request. Proceed (suspect_id None) -> end_round.
    builder.add_conditional_edges(
        "discard",
        route_after_discard,
        {
            "end": END,
            "end_round": "end_round",
        },
    )
    builder.add_edge("end_round", END)
    builder.add_edge("accuse", END)

    return builder.compile(checkpointer=checkpointer or MemorySaver())


# Shared compiled graph for the API layer to import (build once at startup).
graph = build_graph()
