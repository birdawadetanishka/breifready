from backend.schemas import AIAnalysis

SECTIONS = [
    ("Deliverables", "deliverable"),
    ("Features", "feature"),
    ("Constraints and dates", "constraint"),
    ("Client responsibilities", "responsibility"),
    ("Exclusions", "exclusion"),
]



def build_brief(analysis: AIAnalysis) -> str:
    lines = ["PROJECT BRIEF"]
    for heading, kind in SECTIONS:
        items = [f"- {f.detail}" for f in analysis.confirmed if f.kind == kind]
        lines += ["", heading] + (items or ["- To be confirmed"])

    open_items = [f"- {f.title}: To be confirmed"
                  for f in analysis.unclear + analysis.missing]
    lines += ["", "Unresolved information"] + (open_items or ["- None identified"])
    return "\n".join(lines)



def build_checklist(analysis: AIAnalysis) -> list[dict]:
    confirmed = [{"task": f.detail, "status": "confirmed"}
                 for f in analysis.confirmed
                 if f.kind in ("deliverable", "feature")]
    pending = [{"task": f"Confirm: {f.title}", "status": "to_be_confirmed"}
               for f in analysis.unclear + analysis.missing]
    return confirmed + pending