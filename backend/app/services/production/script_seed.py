from typing import Any, Dict, List


def generate_seed_script(config: Dict[str, Any]) -> List[Dict[str, Any]]:
    topic = config.get("topic", "the current topic")
    title = config.get("title") or topic.replace("_", " ").title()
    key_points = [kp for kp in config.get("key_points", []) if kp]

    script: List[Dict[str, Any]] = [
        {
            "speaker": "phil",
            "text": f"Welcome back to the Phil and Jim Dandy Show. Today we are digging into {title}.",
            "emotion": "enthusiastic",
            "pause_after": 0.5,
            "line_number": 1,
        },
        {
            "speaker": "jim",
            "text": f"That is the topic, and we are going to keep it practical, useful, and worth your time.",
            "emotion": "measured",
            "pause_after": 0.5,
            "line_number": 2,
        },
    ]

    next_line = 3
    for point in key_points:
        readable = point.replace("_", " ")
        script.append(
            {
                "speaker": "phil",
                "text": f"Phil says this matters because {readable} is where the energy and opportunity start to show up.",
                "emotion": "excited",
                "pause_after": 0.5,
                "line_number": next_line,
            }
        )
        next_line += 1
        script.append(
            {
                "speaker": "jim",
                "text": f"Jim says the real test is whether {readable} holds up in the real world and actually helps people.",
                "emotion": "pragmatic",
                "pause_after": 0.5,
                "line_number": next_line,
            }
        )
        next_line += 1

    script.append(
        {
            "speaker": "phil",
            "text": "We will keep building this out, but this gives us a strong starting script to edit and produce.",
            "emotion": "warm",
            "pause_after": 0.5,
            "line_number": next_line,
        }
    )
    next_line += 1
    script.append(
        {
            "speaker": "jim",
            "text": "And that means less wasted motion, better structure, and a faster path to a finished episode.",
            "emotion": "steady",
            "pause_after": 0.5,
            "line_number": next_line,
        }
    )

    return script

