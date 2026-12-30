import re

from backend.schemas import AIAnalysis



def find_in_original(quote: str, message: str) -> str | None:
    words = quote.split()
    if not words:
        return None

    patterns = []
    for word in words:
        pattern = ""
        for char in word:
            if char in "'‘’":
                pattern += "['‘’]"  
            elif char in '"“”':
                pattern += '["“”]'
            else:
                pattern += re.escape(char)
        patterns.append(pattern)

   
    full_pattern = r"(?<!\w)" + r"\s+".join(patterns) + r"(?!\w)"
    match = re.search(full_pattern, message)
    return match.group(0) if match else None



def validate_evidence(analysis: AIAnalysis, message: str) -> tuple[AIAnalysis, int]:
    rejected_titles = set()

    def keep_verified(findings):
        kept = []
        for finding in findings:
            matches = [find_in_original(q, message) for q in finding.evidence]
            if all(matches):
                kept.append(finding.model_copy(update={"evidence": matches}))
            else:
                rejected_titles.add(finding.title)
        return kept

    confirmed = keep_verified(analysis.confirmed)
    unclear = keep_verified(analysis.unclear)
    questions = [q for q in analysis.questions if q.related_to not in rejected_titles]

    checked = analysis.model_copy(
        update={"confirmed": confirmed, "unclear": unclear, "questions": questions}
    )
    return checked, len(rejected_titles)