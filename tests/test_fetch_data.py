import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import fetch_data as fd  # noqa: E402


class ClassifyMatchRegressionTests(unittest.TestCase):
    def test_word_their_does_not_misclassify_founder_as_heir(self) -> None:
        person = {
            "uri": "synthetic-founder",
            "personName": "Jane Founder",
            "finalWorth": 5000,
            "source": "Software",
            "selfMade": True,
            "selfMadeRank": 8,
            "bios": [
                "Jane Founder is the cofounder and CEO of AcmeCloud, which helps teams secure their apps."
            ],
            "abouts": [],
        }
        inc, role, *_ = fd.classify_match(person, "ACME", "AcmeCloud Inc.", 4e9)
        self.assertTrue(inc)
        self.assertEqual(role, "Co-Founder")

    def test_short_ticker_ant_does_not_match_giant_in_bio(self) -> None:
        person = {
            "uri": "synthetic-real-estate",
            "personName": "Real Estate Tycoon",
            "finalWorth": 10000,
            "source": "Real estate",
            "selfMade": True,
            "selfMadeRank": 8,
            "bios": ["He worked with construction giant Bechtel before building luxury towers."],
            "abouts": [],
        }
        inc, *_ = fd.classify_match(person, "ANT", "Anthropic, PBC", 3e9)
        self.assertFalse(inc)

    def test_vc_investor_bio_mentioning_company_is_excluded(self) -> None:
        person = {
            "uri": "synthetic-vc",
            "personName": "Sequoia Partner",
            "finalWorth": 8000,
            "source": "Venture capital",
            "selfMade": True,
            "selfMadeRank": 8,
            "bios": ["At Sequoia Capital, he invested in companies such as Alphabet and ServiceNow."],
            "abouts": [],
        }
        inc, *_ = fd.classify_match(person, "GOOGL", "Alphabet Inc.", 2e9)
        self.assertFalse(inc)

    def test_pre_ipo_investor_with_cofounder_boilerplate_is_excluded(self) -> None:
        person = {
            "uri": "synthetic-preipo",
            "personName": "Early Backer",
            "finalWorth": 5000,
            "source": "Advertising technology",
            "selfMade": True,
            "selfMadeRank": 8,
            "bios": [
                "Early Backer is a pre-IPO investor in AppLovin.",
                "He is one of eight billionaires from AppLovin, including the company's cofounder and CEO Adam Foroughi.",
            ],
            "abouts": [],
        }
        inc, *_ = fd.classify_match(person, "APP", "AppLovin", 3e9)
        self.assertFalse(inc)

    def test_cofounded_past_tense_matches_cofounder(self) -> None:
        person = {
            "uri": "synthetic-cofounded",
            "personName": "Fred Builder",
            "finalWorth": 4000,
            "source": "Software",
            "selfMade": True,
            "selfMadeRank": 8,
            "bios": ["Fred Builder cofounded enterprise software company ServiceNow in 2004."],
            "abouts": [],
        }
        inc, role, *_ = fd.classify_match(person, "NOW", "ServiceNow", 1e9)
        self.assertTrue(inc)
        self.assertEqual(role, "Co-Founder")


if __name__ == "__main__":
    unittest.main()
