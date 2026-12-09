"""Bound provider input without creating or persisting AI summaries."""


def chat_context(messages, max_messages=15, max_chars=12000):
    values = [{"role": m.role, "content": m.content} for m in messages]
    recent_limit = max_messages - 2 if len(values) > max_messages else max_messages
    char_limit = max_chars - 1200 if len(values) > max_messages else max_chars
    start = 0
    while (
        len(values) - start > recent_limit
        or sum(len(m["content"]) for m in values[start:]) > char_limit
    ):
        if start + 2 >= len(values):
            break
        start += 2
    recent = values[start:]
    # Preserve a compact opening exchange when space permits, alongside recent turns.
    if start >= 2 and len(recent) + 2 <= max_messages:
        opening = [{**m, "content": m["content"][:600]} for m in values[:2]]
        if sum(len(m["content"]) for m in opening + recent) <= max_chars:
            return opening + recent
    return recent
