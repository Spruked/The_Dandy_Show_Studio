from datetime import datetime
from typing import Any, Dict, List, Optional, Sequence


class DandyHarmonizer:
    """
    Orchestrates Phil (expander) and Jim (filter) turn-taking.
    Handles pacing, wait-what injections, and segment boundaries.
    """

    def __init__(self, phil_skg, jim_skg):
        self.phil = phil_skg
        self.jim = jim_skg
        self.segment_counter = 0

    def generate_segment(self, topic: str, context: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        """
        Produce a single conversational segment:
          Phil opener -> Jim response -> Phil expansion -> Jim compression
        """
        context = dict(context or {})
        context.setdefault("current_topic", topic)
        exchanges: List[Dict[str, Any]] = []
        self.segment_counter += 1

        # Opening: Phil starts, Jim grounds
        phil_open = self.phil.generate_response(context, conversation_stage="opening")
        exchanges.append(self._with_meta("phil", phil_open, "opening"))

        jim_first = self.jim.generate_response(context, phil_open["text"])
        exchanges.append(self._with_meta("jim", jim_first, "response"))

        # Expansion / wait-what handled inside Phil state machine
        phil_expand = self.phil.generate_response(context, jim_first["text"], conversation_stage="expansion")
        exchanges.append(self._with_meta("phil", phil_expand, "expansion"))

        # Jim compression
        jim_close = self.jim.generate_response(context, phil_expand["text"])
        exchanges.append(self._with_meta("jim", jim_close, "closure"))

        return exchanges

    def run_loop(self, topics: Sequence[str]) -> List[Dict[str, Any]]:
        """Generate a list of exchanges across multiple topics."""
        transcript: List[Dict[str, Any]] = []
        for topic in topics:
            transcript.extend(self.generate_segment(topic))
        return transcript

    def _with_meta(self, speaker: str, payload: Dict[str, Any], stage: str) -> Dict[str, Any]:
        enriched = dict(payload)
        enriched.setdefault("speaker", speaker)
        enriched.setdefault("stage", stage)
        enriched.setdefault("timestamp", datetime.now().isoformat())
        enriched.setdefault("segment_index", self.segment_counter)
        return enriched
