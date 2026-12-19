"""Lexicon baseline + crisis safety net.

Replaced by the BERT component in the ML step. Every word list here is a PLACEHOLDER and must be
reviewed by the supervisor and, where possible, a mental-health professional (proposal section 3.3.3),
especially the Kiswahili and Sheng terms.
"""
import re

# Phrases that always raise distress_flag. The flag only triggers a gentle link to /crisis in the UI.
CRISIS_PHRASES = [
    "kill myself", "end my life", "want to die", "wanna die", "suicide", "suicidal",
    "don't want to live", "do not want to live", "better off dead", "no reason to live",
    "hurt myself", "end it all",
    "nataka kufa", "ninataka kujiua", "sitaki kuishi", "kujiua", "nimechoka na maisha",
]

NEGATIVE = {
    "sad", "hopeless", "worthless", "tired", "alone", "lonely", "anxious", "scared", "hate",
    "cry", "crying", "empty", "stressed", "depressed", "hurt", "afraid", "overwhelmed",
    "huzuni", "uchungu", "nimechoka", "kulia", "hofu", "woga", "mfadhaiko",
}
POSITIVE = {
    "happy", "good", "great", "grateful", "hopeful", "excited", "better", "love", "proud",
    "furaha", "vizuri", "nzuri", "asante", "tumaini",
}
SW_WORDS = {
    "na", "ya", "wa", "kwa", "sana", "sijui", "leo", "hii", "ni", "hapa", "kuna", "mimi", "yangu",
    "lakini", "kwamba", "sitaki", "nataka", "maisha", "rafiki", "pole", "tafadhali", "asante",
    "nimechoka", "huzuni", "furaha", "nzuri", "vizuri",
}
EN_WORDS = {
    "the", "and", "is", "i", "i'm", "am", "to", "of", "a", "in", "it", "my", "me", "not", "but",
    "you", "feel", "so", "that", "this", "with", "have", "just", "very", "for", "are", "don't",
}


def _tokens(text: str) -> list[str]:
    return re.findall(r"[a-z']+", text.lower())


def _language(tokens: list[str]) -> str:
    sw = sum(t in SW_WORDS for t in tokens)
    en = sum(t in EN_WORDS for t in tokens)
    if sw and en and min(sw, en) / max(sw, en) >= 0.3:
        return "mixed"
    return "sw" if sw > en else "en"  # Sheng needs its own lexicon (built in the data step)


def analyze_baseline(text: str) -> dict:
    lowered = text.lower()
    tokens = _tokens(lowered)
    neg = sum(t in NEGATIVE for t in tokens)
    pos = sum(t in POSITIVE for t in tokens)
    crisis = any(p in lowered for p in CRISIS_PHRASES)

    sentiment = "negative" if neg > pos else "positive" if pos > neg else "neutral"
    return {
        "lang": _language(tokens),
        "sentiment": sentiment,
        "emotion_probs": {},  # filled by the BERT emotion head later
        "distress_flag": crisis or neg >= 3,
    }

def analyze(text: str) -> dict:
    """Keyword baseline by default. With ENABLE_MODEL=1 the trained model also scores the text.
    The support-link flag (distress_flag) always comes from the keyword rules, never from the model."""
    import os

    result = analyze_baseline(text)
    if os.getenv("ENABLE_MODEL") != "1":
        return result
    try:
        from ml import bert_encoder

        out = bert_encoder.predict(text)
    except Exception:
        out = None
    if out:
        prob, run_id, _ = out
        negative = prob >= float(os.getenv("MODEL_THRESHOLD", "0.5"))
        result["model_score"] = round(prob, 4)
        result["model_negative"] = negative
        result["model_run"] = run_id
        if negative:
            result["sentiment"] = "negative"
    return result
