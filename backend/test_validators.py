import unittest

from backend.schemas import AIAnalysis
from backend.validators import find_in_original, validate_evidence

MESSAGE = "I don’t need a blog. I am happy with three\n  pages."


class EvidenceTests(unittest.TestCase):
    def test_returns_original_wording(self):
        self.assertEqual(find_in_original("don't need", MESSAGE), "don’t need")
        self.assertEqual(find_in_original("three pages", MESSAGE), "three\n  pages")

    def test_rejects_false_quotes(self):
        for quote in ["modern design", "app", "   "]:
            self.assertIsNone(find_in_original(quote, MESSAGE))

    def test_removes_finding_and_its_question(self):
        analysis = AIAnalysis.model_validate({
            "confirmed": [], "missing": [],
            "unclear": [{"title": "Style", "detail": "d", "reason": "r",
                         "evidence": ["modern"]}],
            "questions": [{"question": "Which style?", "priority": "low",
                           "related_to": "Style"}],
        })
        checked, rejected = validate_evidence(analysis, MESSAGE)
        self.assertEqual((checked.unclear, checked.questions, rejected), ([], [], 1))


if __name__ == "__main__":
    unittest.main()