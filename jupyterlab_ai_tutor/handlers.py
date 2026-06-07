"""Server-side LLM proxy for JupyterLab AI Tutor.

The frontend never receives the API key. Configure the provider with:

- AI_TUTOR_LLM_API_KEY
- AI_TUTOR_LLM_BASE_URL, default: https://api.openai.com/v1
- AI_TUTOR_LLM_MODEL, default: gpt-5-mini-2025-08-07
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from typing import Any

from jupyter_server.base.handlers import JupyterHandler
from jupyter_server.utils import url_path_join
from tornado import web


class AiTutorChatHandler(JupyterHandler):
    """Authenticated same-origin endpoint for AI Tutor button requests."""

    @web.authenticated
    def post(self) -> None:
        payload = self.get_json_body() or {}
        api_key = os.environ.get("AI_TUTOR_LLM_API_KEY", "").strip()
        model = os.environ.get("AI_TUTOR_LLM_MODEL", "gpt-5-mini-2025-08-07").strip()
        base_url = os.environ.get("AI_TUTOR_LLM_BASE_URL", "https://api.openai.com/v1").strip().rstrip("/")

        if not api_key or not model:
            self.set_status(400)
            self.finish({
                "ok": False,
                "error": "LLM is not configured. Set AI_TUTOR_LLM_API_KEY on the JupyterLab server process."
            })
            return

        action = str(payload.get("action", "hint"))
        context = payload.get("context", {})
        messages = build_messages(action, context if isinstance(context, dict) else {})
        request_body = {
            "model": model,
            "messages": messages,
            "reasoning_effort": "minimal",
            "max_completion_tokens": 800
        }

        try:
            result = post_openai_compatible_chat(base_url, api_key, request_body)
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            self.set_status(exc.code)
            self.finish({"ok": False, "error": f"LLM HTTP error {exc.code}: {detail[:1000]}"})
            return
        except Exception as exc:  # noqa: BLE001 - surfaced to local authenticated user only
            self.set_status(502)
            self.finish({"ok": False, "error": f"LLM request failed: {exc}"})
            return

        text = extract_response_text(result)
        if not text:
            self.set_status(502)
            self.finish({
                "ok": False,
                "error": "The LLM returned an empty message. Try increasing max_completion_tokens or lowering reasoning effort."
            })
            return
        self.finish({"ok": True, "text": text, "model": model})


def setup_handlers(server_app: Any) -> None:
    host_pattern = ".*$"
    base_url = server_app.web_app.settings["base_url"]
    route = url_path_join(base_url, "jupyterlab-ai-tutor", "chat")
    server_app.web_app.add_handlers(host_pattern, [(route, AiTutorChatHandler)])
    server_app.log.info("JupyterLab AI Tutor server extension loaded at %s", route)


def build_messages(action: str, context: dict[str, Any]) -> list[dict[str, str]]:
    action_instruction = {
        "hint": (
            "Give a scaffolded hint for the detected notebook task. "
            "Do not provide the complete solution code."
        ),
        "check": (
            "Help identify likely mistakes in the selected code cell. "
            "If the cell has no student code, say that there is not enough code to check yet and suggest the next small code attempt."
        ),
        "explain": (
            "Explain the selected cell output or visualization conceptually for a beginner. "
            "If there is no saved output, say there is no output to explain yet and tell the student to complete the task in the selected cell, run it, then click Explain Output again."
        )
    }.get(action, "Give concise tutoring guidance.")

    user_context = {
        "assignmentTitle": context.get("assignmentTitle", ""),
        "assignmentType": context.get("assignmentType", ""),
        "currentTaskLabel": context.get("currentTaskLabel", ""),
        "currentTaskText": context.get("currentTaskText", ""),
        "detectionReason": context.get("detectionReason", ""),
        "outputSummary": context.get("outputSummary", ""),
        "selectedCellType": context.get("cellType", ""),
        "selectedCellSource": context.get("cellSource", ""),
        "assignmentMarkdown": context.get("assignmentMarkdown", "")
    }

    return [
        {
            "role": "system",
            "content": (
                "You are a classroom programming tutor inside JupyterLab. "
                "Support beginner students working on a data visualization notebook. "
                "Be concise, specific to the detected task, and avoid giving full answers unless the user asks the teacher-facing system to reveal solutions. "
                "For code, prefer hints, checks, and next-step guidance. "
                "This is not a chat where students paste code or output. Never ask the student to paste code, paste output, share screenshots, or send results here. "
                "Instead, refer to the selected notebook cell: tell the student to edit the selected cell, run the cell, inspect the output below it, and use this AI Tutor button again. "
                "Avoid phrases like 'paste it here', 'send it to me', 'tell me', or 'if you provide'. "
                "When a selected code cell has no saved output, Explain Output should not pretend to interpret an output; it should explain what the eventual output should mean and then instruct the student to run the selected cell and click Explain Output again."
            )
        },
        {
            "role": "user",
            "content": f"{action_instruction}\n\nNotebook context JSON:\n{json.dumps(user_context, ensure_ascii=False, indent=2)}"
        }
    ]


def post_openai_compatible_chat(base_url: str, api_key: str, body: dict[str, Any]) -> dict[str, Any]:
    data = json.dumps(body).encode("utf-8")
    request = urllib.request.Request(
        f"{base_url}/chat/completions",
        data=data,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        },
        method="POST"
    )
    with urllib.request.urlopen(request, timeout=45) as response:
        return json.loads(response.read().decode("utf-8"))


def extract_response_text(result: dict[str, Any]) -> str:
    choices = result.get("choices") or []
    if not choices:
        return "The LLM returned no choices."

    message = choices[0].get("message") or {}
    content = message.get("content")
    if isinstance(content, str):
        return content.strip()

    return json.dumps(result, ensure_ascii=False)[:1000]
