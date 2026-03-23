from datetime import datetime
from typing import Dict, List, Optional

import networkx as nx


class DandyCommunicationLayer:
    def __init__(self, phil_skg, jim_skg):
        self.phil = phil_skg
        self.jim = jim_skg
        self.conversation_history: List[Dict] = []
        self.banter_evolution = nx.DiGraph()
        self.personality_settings: Dict = {}

    def orchestrate_banter(
        self,
        episode_script: Dict,
        audience_feedback: Optional[List] = None,
        line_callback=None,
    ) -> List[Dict]:
        self.personality_settings = episode_script.get("personality_settings", {}) or {}
        conversation: List[Dict] = []
        topics = episode_script.get("topics") or [episode_script.get("topic", "general")]

        for topic in topics:
            topic_conversation = self._generate_topic_banter(topic, episode_script, line_callback)
            conversation.extend(topic_conversation)
            self._learn_from_segment(topic_conversation, audience_feedback)

        self.conversation_history.extend(conversation)
        return conversation

    def _generate_topic_banter(self, topic: str, script: Dict, line_callback=None) -> List[Dict]:
        exchanges: List[Dict] = []
        context = {
            "current_topic": topic,
            "script_points": script.get("key_points", []),
            "audience": script.get("audience", "general"),
            "intensity": script.get("intensity", "medium"),
        }

        phil_response = self.phil.generate_response(context)
        phil_exchange = {
            "speaker": "Phil",
            "text": phil_response["text"],
            "emotional_state": phil_response.get("emotional_state", {}),
            "timestamp": datetime.now().isoformat(),
        }
        exchanges.append(phil_exchange)
        if line_callback:
            line_callback(phil_exchange)

        jim_response = self.jim.generate_response(context, phil_response["text"])
        jim_exchange = {
            "speaker": "Jim",
            "text": jim_response["text"],
            "emotional_state": jim_response.get("emotional_state", {}),
            "brotherly_dynamic": jim_response.get("brotherly_dynamic"),
            "timestamp": datetime.now().isoformat(),
        }
        exchanges.append(jim_exchange)
        if line_callback:
            line_callback(jim_exchange)

        for _ in range(2):
            phil_followup = self.phil.generate_response(context, jim_response["text"])
            phil_exchange = {
                "speaker": "Phil",
                "text": phil_followup["text"],
                "emotional_state": phil_followup.get("emotional_state", {}),
                "timestamp": datetime.now().isoformat(),
            }
            exchanges.append(phil_exchange)
            if line_callback:
                line_callback(phil_exchange)

            jim_response = self.jim.generate_response(context, phil_followup["text"])
            jim_exchange = {
                "speaker": "Jim",
                "text": jim_response["text"],
                "emotional_state": jim_response.get("emotional_state", {}),
                "brotherly_dynamic": jim_response.get("brotherly_dynamic"),
                "timestamp": datetime.now().isoformat(),
            }
            exchanges.append(jim_exchange)
            if line_callback:
                line_callback(jim_exchange)

            if self._needs_de_escalation(exchanges):
                break

        return exchanges

    def _needs_de_escalation(self, exchanges: List[Dict]) -> bool:
        if len(exchanges) > 6:
            return True
        for exchange in exchanges[-2:]:
            frustration = exchange.get("emotional_state", {}).get("frustration", 0)
            if frustration and frustration > 3:
                return True
        return False

    def _learn_from_segment(self, conversation: List[Dict], audience_feedback: Optional[List]):
        if not audience_feedback:
            return

        positive_feedback = [item for item in audience_feedback if item.get("response") == "positive"]
        for feedback in positive_feedback:
            timestamp = feedback.get("timestamp")
            relevant_exchange = next((entry for entry in conversation if entry["timestamp"] == timestamp), None)
            if not relevant_exchange:
                continue

            pattern = {
                "speaker": relevant_exchange["speaker"],
                "topic": feedback.get("topic"),
                "humor_style": self._extract_humor_pattern(relevant_exchange["text"]),
                "audience_score": feedback.get("score", 0),
            }

            if hasattr(self.phil, "learn_from_interaction"):
                self.phil.learn_from_interaction({"pattern": pattern, "success": True})
            if hasattr(self.jim, "learn_from_interaction"):
                self.jim.learn_from_interaction({"pattern": pattern, "success": True})

    def _extract_humor_pattern(self, text: str) -> str:
        if "!" in text and "?" in text:
            return "exclamation_question"
        if "!" in text:
            return "enthusiastic"
        if "?" in text:
            return "skeptical"
        return "neutral"
