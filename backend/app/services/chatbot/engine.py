"""
LangGraph-based AI interview engine.
Uses OpenAI to dynamically generate interview questions in a natural conversation.
Falls back to rule-based mode if no GOOGLE_API_KEY is set.
"""

import uuid
import json
import logging
import random
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List, TypedDict

from app.services.chatbot.questions import (
    get_all_questions_for_role,
    get_total_questions,
    PHASES,
    TYPING_TEST_PARAGRAPHS,
)
from app.services.chatbot.validators import validate_response
from app.services.chatbot.prompts import (
    INTERVIEWER_SYSTEM,
    PHASE_DIRECTIVES,
    EXTRACT_FROM_ANSWER,
    INTERVIEW_GREETING,
)
from app.config import settings

logger = logging.getLogger(__name__)

# In-memory session store
_sessions: Dict[str, Dict[str, Any]] = {}

# Phase flow order
PHASE_ORDER = [1, 2, 3, 4, 5, 6, 7, 8]

# How many questions per phase (approximate — AI decides when enough data is collected)
PHASE_MIN_QUESTIONS = {1: 3, 2: 3, 3: 4, 4: 2, 5: 3, 6: 4, 7: 1, 8: 1}
PHASE_MAX_QUESTIONS = {1: 7, 2: 7, 3: 8, 4: 5, 5: 6, 6: 7, 7: 2, 8: 2}


class InterviewEngine:
    """
    AI-powered interview engine using LangChain + LangGraph.
    Each phase uses the LLM to generate contextual, natural questions.
    Falls back to predefined questions if LLM is unavailable.
    """

    def __init__(self):
        self.llm = None
        self._init_llm()

    def _init_llm(self):
        """Initialize LLM — tries OpenRouter first, then Gemini, else rule-based."""
        if settings.OPENROUTER_API_KEY:
            try:
                from langchain_openai import ChatOpenAI
                self.llm = ChatOpenAI(
                    model=settings.OPENROUTER_MODEL,
                    temperature=settings.LLM_TEMPERATURE,
                    api_key=settings.OPENROUTER_API_KEY,
                    base_url=settings.OPENROUTER_BASE_URL,
                    default_headers={"HTTP-Referer": "https://hr-chatbot.local", "X-Title": "HR Chatbot"},
                )
                logger.info(f"LLM initialized via OpenRouter ({settings.OPENROUTER_MODEL}) — AI mode enabled")
            except Exception as e:
                logger.warning(f"OpenRouter init failed: {e}. Trying Gemini...")
                self.llm = None

        if self.llm is None and settings.GOOGLE_API_KEY:
            try:
                from langchain_google_genai import ChatGoogleGenerativeAI
                self.llm = ChatGoogleGenerativeAI(
                    model=settings.LLM_MODEL,
                    temperature=settings.LLM_TEMPERATURE,
                    google_api_key=settings.GOOGLE_API_KEY,
                )
                logger.info(f"LLM initialized via Google Gemini ({settings.LLM_MODEL}) — AI mode enabled")
            except Exception as e:
                logger.warning(f"Gemini init failed: {e}. Running in rule-based mode.")
                self.llm = None

        if self.llm is None:
            logger.info("No LLM configured. Running in rule-based mode.")

    # ──────────────────────────────────────────────────────
    #  SESSION MANAGEMENT
    # ──────────────────────────────────────────────────────

    def start_session(self, role: str, candidate_email: Optional[str] = None) -> Dict[str, Any]:
        """Start a new interview session."""
        session_id = str(uuid.uuid4())

        # Determine mode
        ai_mode = self.llm is not None

        if ai_mode:
            session = self._create_ai_session(session_id, role, candidate_email)
        else:
            session = self._create_rulebased_session(session_id, role, candidate_email)

        _sessions[session_id] = session
        return {
            "session_id": session_id,
            "first_question": session["first_question"],
            "total_questions": session["total_questions"],
            "current_phase": 1,
        }

    def get_session(self, session_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve a session."""
        return _sessions.get(session_id)

    # ──────────────────────────────────────────────────────
    #  AI-POWERED SESSION
    # ──────────────────────────────────────────────────────

    def _create_ai_session(self, session_id: str, role: str, email: Optional[str]) -> Dict:
        """Create an AI-powered interview session."""
        # Generate greeting via LLM
        greeting = self._generate_ai_greeting(role)

        return {
            "session_id": session_id,
            "role": role,
            "candidate_email": email,
            "mode": "ai",
            "current_phase": 1,
            "phase_question_count": 0,
            "conversation": [{"role": "assistant", "content": greeting}],
            "collected_data": {},
            "responses": {},
            "total_questions": sum(PHASE_MIN_QUESTIONS.values()) + 5,  # approximate
            "questions_asked": 0,
            "started_at": datetime.now(timezone.utc).isoformat(),
            "last_activity": datetime.now(timezone.utc).isoformat(),
            "status": "in_progress",
            "first_question": greeting,
            "typing_test_active": False,
            "typing_test_paragraph": None,
            "typing_test_start_time": None,
        }

    def _generate_ai_greeting(self, role: str) -> str:
        """Generate a personalized greeting using the LLM."""
        try:
            from langchain_core.messages import SystemMessage, HumanMessage
            response = self.llm.invoke([
                SystemMessage(content=f"""You are a warm, professional HR interviewer. 
Generate a brief welcome message for a candidate interviewing for the {role} position at {settings.COMPANY_NAME}.
Keep it to 3-4 sentences. Mention the role, that it will take 20-30 minutes, and that they should answer naturally.
End by asking their full name as the first question.
Use a couple relevant emojis to keep it friendly."""),
                HumanMessage(content="Generate the greeting message.")
            ])
            return response.content
        except Exception as e:
            logger.warning(f"AI greeting failed: {e}, using template")
            return INTERVIEW_GREETING.format(role=role, company=settings.COMPANY_NAME)

    # ──────────────────────────────────────────────────────
    #  PROCESS RESPONSE (main entry point)
    # ──────────────────────────────────────────────────────

    def process_response(self, session_id: str, answer: str) -> Dict[str, Any]:
        """Process a candidate's response and return the next question."""
        session = _sessions.get(session_id)
        if not session:
            return {"error": "Session not found. Please start a new interview."}

        if session["status"] == "completed":
            return {"error": "This interview has already been completed."}

        session["last_activity"] = datetime.now(timezone.utc).isoformat()

        if session["mode"] == "ai":
            return self._process_ai_response(session, answer)
        else:
            return self._process_rulebased_response(session, answer)

    def _process_ai_response(self, session: Dict, answer: str) -> Dict[str, Any]:
        """Process response in AI mode using LangGraph-style phase transitions."""
        current_phase = session["current_phase"]

        # Handle special phases
        if current_phase == 7:
            return self._handle_typing_test(session, answer)
        if current_phase == 8:
            return self._handle_document_and_confirm(session, answer)

        # Record the candidate's answer in conversation
        session["conversation"].append({"role": "user", "content": answer})
        session["questions_asked"] += 1

        # Store raw response
        q_key = f"p{current_phase}_q{session['phase_question_count']}"
        session["responses"][q_key] = {
            "question": self._get_last_ai_question(session),
            "answer": answer.strip(),
            "phase": current_phase,
            "answered_at": datetime.now(timezone.utc).isoformat(),
        }

        # Extract structured data from the answer
        self._extract_data_from_answer(session, answer, current_phase)

        session["phase_question_count"] += 1

        # Decide: more questions in this phase, or move to next?
        should_advance = self._should_advance_phase(session)

        if should_advance:
            # Move to next phase
            next_phase_idx = PHASE_ORDER.index(current_phase) + 1
            if next_phase_idx >= len(PHASE_ORDER):
                return self._build_completion_response(session)

            session["current_phase"] = PHASE_ORDER[next_phase_idx]
            session["phase_question_count"] = 0

            # Handle special transition to phase 7 or 8
            if session["current_phase"] == 7:
                return self._start_typing_test_phase(session)
            if session["current_phase"] == 8:
                return self._start_document_phase(session)

        # Generate next AI question
        next_question = self._generate_next_question(session)
        session["conversation"].append({"role": "assistant", "content": next_question})

        return self._build_response(session, next_question)

    def _should_advance_phase(self, session: Dict) -> bool:
        """Decide if the current phase has collected enough information."""
        phase = session["current_phase"]
        count = session["phase_question_count"]
        min_q = PHASE_MIN_QUESTIONS.get(phase, 3)
        max_q = PHASE_MAX_QUESTIONS.get(phase, 7)

        # Always advance if we hit max
        if count >= max_q:
            return True

        # Don't advance if under minimum
        if count < min_q:
            return False

        # Between min and max: ask LLM if enough data collected
        try:
            from langchain_core.messages import SystemMessage, HumanMessage
            phase_name = PHASES.get(phase, f"Phase {phase}")
            directive = PHASE_DIRECTIVES.get(phase, "")
            collected = json.dumps(session["collected_data"], indent=2, default=str)

            response = self.llm.invoke([
                SystemMessage(content=f"""You are evaluating if an interview phase is complete.
Phase: {phase_name}
Required information per the directive:
{directive}

Data collected so far:
{collected}

Questions asked in this phase: {count}

Respond with ONLY 'YES' if enough information for this phase has been gathered, or 'NO' if more questions are needed."""),
                HumanMessage(content="Is this phase complete?")
            ])

            return response.content.strip().upper().startswith("YES")
        except Exception as e:
            logger.warning(f"Phase completion check failed: {e}, using count-based fallback")
            return count >= min_q + 1

    def _generate_next_question(self, session: Dict) -> str:
        """Generate the next interview question using the LLM."""
        phase = session["current_phase"]
        phase_name = PHASES.get(phase, f"Phase {phase}")
        role = session["role"]

        # Build directive
        directive = PHASE_DIRECTIVES.get(phase, "Ask relevant questions for this phase.")
        if phase == 6:
            directive = directive.format(role=role)

        # Build conversation history string
        conv_history = self._format_conversation(session)

        # Build collected fields summary
        collected = json.dumps(session["collected_data"], indent=2, default=str)

        prompt = INTERVIEWER_SYSTEM.format(
            role=role,
            company=settings.COMPANY_NAME,
            phase_name=phase_name,
            phase_directive=directive,
            conversation_history=conv_history,
            collected_fields=collected,
        )

        try:
            from langchain_core.messages import SystemMessage, HumanMessage
            response = self.llm.invoke([
                SystemMessage(content=prompt),
                HumanMessage(content="Generate your next interviewer message with one question.")
            ])

            text = response.content.strip()

            # If AI says phase is complete, advance
            if "[PHASE_COMPLETE]" in text:
                next_idx = PHASE_ORDER.index(phase) + 1
                if next_idx < len(PHASE_ORDER):
                    session["current_phase"] = PHASE_ORDER[next_idx]
                    session["phase_question_count"] = 0

                    if session["current_phase"] == 7:
                        return self._typing_test_intro()
                    if session["current_phase"] == 8:
                        return self._document_intro()

                    return self._generate_next_question(session)
                else:
                    return "Thank you! You've completed all sections. Please type 'submit' to finalize your interview."

            return text
        except Exception as e:
            logger.error(f"AI question generation failed: {e}")
            # Fallback to a generic question
            return f"Thank you. Could you tell me more about yourself related to {phase_name.lower()}?"

    def _extract_data_from_answer(self, session: Dict, answer: str, phase: int):
        """Use the LLM to extract structured data from the candidate's answer."""
        if not self.llm:
            return

        phase_name = PHASES.get(phase, f"Phase {phase}")
        last_question = self._get_last_ai_question(session)

        prompt = EXTRACT_FROM_ANSWER.format(
            phase_name=phase_name,
            topic=last_question[:100] if last_question else phase_name,
            answer=answer,
        )

        try:
            from langchain_core.messages import SystemMessage, HumanMessage
            response = self.llm.invoke([
                SystemMessage(content="You are a precise data extraction system. Return only valid JSON."),
                HumanMessage(content=prompt)
            ])

            text = response.content.strip()
            # Clean markdown code blocks if present
            if text.startswith("```"):
                text = text.split("\n", 1)[1] if "\n" in text else text[3:]
                text = text.rsplit("```", 1)[0]
            
            extracted = json.loads(text)
            if isinstance(extracted, dict):
                # Merge into collected_data (don't overwrite existing)
                for key, value in extracted.items():
                    if value is not None and value != "":
                        session["collected_data"][key] = value
                        logger.debug(f"Extracted: {key} = {value}")
        except (json.JSONDecodeError, Exception) as e:
            logger.warning(f"Data extraction failed: {e}")

    # ──────────────────────────────────────────────────────
    #  SPECIAL PHASES (typing test + document upload)
    # ──────────────────────────────────────────────────────

    def _start_typing_test_phase(self, session: Dict) -> Dict[str, Any]:
        """Transition to typing test phase."""
        msg = self._typing_test_intro()
        session["conversation"].append({"role": "assistant", "content": msg})
        return self._build_response(session, msg)

    def _typing_test_intro(self) -> str:
        return "⌨️ **Typing Speed Test**\n\nWe have a brief typing test to assess your keyboard skills. Type **'ready'** to start the 60-second test, or **'skip'** to skip it."

    def _start_document_phase(self, session: Dict) -> Dict[str, Any]:
        """Transition to document upload phase."""
        msg = self._document_intro()
        session["conversation"].append({"role": "assistant", "content": msg})
        return self._build_response(session, msg)

    def _document_intro(self) -> str:
        return "📎 **Document Upload**\n\nYou can upload your resume using the upload button (PDF, DOC, or DOCX). Type **'skip'** to skip, or **'upload'** when done."

    def _handle_typing_test(self, session: Dict, answer: str) -> Dict[str, Any]:
        """Handle typing test flow."""
        answer_lower = answer.strip().lower()

        if answer_lower == "skip":
            session["responses"]["p7_typing"] = {
                "question": "Typing Test",
                "answer": "Skipped",
                "skipped": True,
                "answered_at": datetime.now(timezone.utc).isoformat(),
            }
            # Advance to phase 8
            session["current_phase"] = 8
            session["phase_question_count"] = 0
            return self._start_document_phase(session)

        if answer_lower == "ready" and not session.get("typing_test_active"):
            paragraph = random.choice(TYPING_TEST_PARAGRAPHS)
            session["typing_test_active"] = True
            session["typing_test_paragraph"] = paragraph
            session["typing_test_start_time"] = datetime.now(timezone.utc).isoformat()

            msg = f"⌨️ **Typing Test Started!** Timer: 60 seconds\n\nType the following paragraph:\n\n---\n{paragraph}\n---\n\n*Start typing now!*"
            session["conversation"].append({"role": "assistant", "content": msg})
            return self._build_response(session, msg, phase=7)

        if session.get("typing_test_active"):
            original = session["typing_test_paragraph"]
            start_time = datetime.fromisoformat(session["typing_test_start_time"])
            elapsed = (datetime.now(timezone.utc) - start_time).total_seconds()
            elapsed = min(elapsed, 60)

            typed_chars = len(answer)
            wpm = (typed_chars / 5) / (elapsed / 60) if elapsed > 0 else 0
            correct = sum(1 for a, b in zip(answer, original) if a == b)
            accuracy = (correct / max(len(answer), 1)) * 100

            session["typing_test_active"] = False
            session["responses"]["p7_typing"] = {
                "question": "Typing Test",
                "answer": json.dumps({
                    "wpm": round(wpm, 1),
                    "accuracy": round(accuracy, 1),
                    "duration_seconds": round(elapsed),
                    "total_characters": typed_chars,
                    "correct_characters": correct,
                }),
                "answered_at": datetime.now(timezone.utc).isoformat(),
            }
            session["collected_data"]["typing_wpm"] = round(wpm, 1)
            session["collected_data"]["typing_accuracy"] = round(accuracy, 1)

            result_msg = f"✅ **Typing Test Complete!**\n\n📊 Results:\n- **WPM:** {wpm:.1f}\n- **Accuracy:** {accuracy:.1f}%\n- **Duration:** {elapsed:.0f} seconds"

            # Advance to phase 8
            session["current_phase"] = 8
            session["phase_question_count"] = 0
            doc_msg = self._document_intro()
            full_msg = result_msg + "\n\n" + doc_msg
            session["conversation"].append({"role": "assistant", "content": full_msg})
            return self._build_response(session, full_msg)

        msg = "Type **'ready'** to start the typing test, or **'skip'** to skip it."
        return self._build_response(session, msg, phase=7)

    def _handle_document_and_confirm(self, session: Dict, answer: str) -> Dict[str, Any]:
        """Handle document upload and final confirmation."""
        choice = answer.strip().lower()

        if choice in ("skip", "upload", "uploaded", "done", "later"):
            if choice in ("skip", "later"):
                session["responses"]["p8_resume"] = {
                    "question": "Resume Upload",
                    "answer": "Skipped",
                    "skipped": True,
                    "answered_at": datetime.now(timezone.utc).isoformat(),
                }
            else:
                session["responses"]["p8_resume"] = {
                    "question": "Resume Upload",
                    "answer": "Uploaded via API",
                    "answered_at": datetime.now(timezone.utc).isoformat(),
                }

            confirm_msg = "✅ **Interview Summary**\n\nThank you for completing the interview! Would you like to:\n1. **Review** your answers\n2. **Submit** your interview now\n3. **Go back** and change answers\n\nPlease type your choice (review/submit/back):"
            session["conversation"].append({"role": "assistant", "content": confirm_msg})
            return self._build_response(session, confirm_msg, phase=8)

        if choice in ("submit", "2", "yes"):
            result = self.submit_interview(session["session_id"])
            return {
                "next_question": None,
                "progress_percentage": 100.0,
                "current_question_number": session["total_questions"],
                "total_questions": session["total_questions"],
                "can_go_back": False,
                "phase": 8,
                "is_complete": True,
                "message": "🎉 Thank you for completing the interview! Your responses are being processed.",
            }

        if choice in ("review", "1"):
            review_text = "📋 **Your Interview Summary:**\n\n"
            for qid, resp in session["responses"].items():
                if not resp.get("skipped"):
                    q = resp.get("question", "")[:80]
                    a = str(resp.get("answer", "N/A"))[:100]
                    review_text += f"**Q:** {q}...\n**A:** {a}{'...' if len(str(resp.get('answer', ''))) > 100 else ''}\n\n"
            review_text += "\nType 'submit' to submit, or 'back' to make changes."
            return self._build_response(session, review_text, phase=8)

        if choice in ("back", "3"):
            # Go back to phase 6
            session["current_phase"] = 6
            session["phase_question_count"] = 0
            next_q = self._generate_next_question(session)
            session["conversation"].append({"role": "assistant", "content": next_q})
            return self._build_response(session, next_q)

        return self._build_response(
            session,
            "Please type **review**, **submit**, or **back**.",
            phase=8,
        )

    # ──────────────────────────────────────────────────────
    #  GO BACK
    # ──────────────────────────────────────────────────────

    def go_back(self, session_id: str) -> Dict[str, Any]:
        """Go back to the previous question."""
        session = _sessions.get(session_id)
        if not session:
            return {"error": "Session not found."}

        if session["mode"] == "ai":
            return self._go_back_ai(session)
        else:
            return self._go_back_rulebased(session)

    def _go_back_ai(self, session: Dict) -> Dict[str, Any]:
        """Go back in AI mode — remove last Q&A pair and regenerate."""
        conv = session["conversation"]

        # Remove last assistant + user messages (if they exist)
        if len(conv) >= 2 and conv[-1]["role"] == "user":
            last_answer = conv[-1]["content"]
            conv.pop()  # remove user
            if conv and conv[-1]["role"] == "assistant":
                previous_question = conv[-1]["content"]
                conv.pop()  # remove assistant
            else:
                previous_question = "Let me ask that again."
        elif len(conv) >= 2 and conv[-1]["role"] == "assistant":
            previous_question = conv[-1]["content"]
            conv.pop()  # remove assistant
            if conv and conv[-1]["role"] == "user":
                last_answer = conv[-1]["content"]
                conv.pop()  # remove user
            else:
                last_answer = None
        else:
            return {"error": "Already at the first question."}

        session["questions_asked"] = max(0, session["questions_asked"] - 1)
        if session["phase_question_count"] > 0:
            session["phase_question_count"] -= 1

        # Re-ask the previous question
        session["conversation"].append({"role": "assistant", "content": previous_question})

        return {
            "previous_question": previous_question,
            "current_answer": last_answer if 'last_answer' in dir() else None,
            "current_question_number": max(1, session["questions_asked"]),
        }

    # ──────────────────────────────────────────────────────
    #  STATUS & SUBMIT
    # ──────────────────────────────────────────────────────

    def get_status(self, session_id: str) -> Dict[str, Any]:
        """Get current interview status."""
        session = _sessions.get(session_id)
        if not session:
            return {"error": "Session not found."}
        return {
            "status": session["status"],
            "current_question_number": session.get("questions_asked", 0) + 1,
            "total_questions": session["total_questions"],
            "phase": session.get("current_phase", 1),
            "progress_percentage": self._calc_progress(session),
        }

    def submit_interview(self, session_id: str) -> Dict[str, Any]:
        """Submit the interview for processing."""
        session = _sessions.get(session_id)
        if not session:
            return {"error": "Session not found."}

        # Allow re-submission of already-completed sessions (e.g. from chat phase 8 + button)
        if session["status"] != "completed":
            session["status"] = "completed"
            session["completed_at"] = datetime.now(timezone.utc).isoformat()

        return {
            "session_id": session_id,
            "status": "completed",
            "responses": session["responses"],
            "collected_data": session["collected_data"],
            "role": session["role"],
        }

    # ──────────────────────────────────────────────────────
    #  HELPERS
    # ──────────────────────────────────────────────────────

    def _build_response(self, session: Dict, question: str, phase: int = None) -> Dict[str, Any]:
        """Build a standardized response dict."""
        return {
            "next_question": question,
            "progress_percentage": self._calc_progress(session),
            "current_question_number": session.get("questions_asked", 0) + 1,
            "total_questions": session["total_questions"],
            "can_go_back": session.get("questions_asked", 0) > 0,
            "phase": phase or session.get("current_phase", 1),
            "is_complete": False,
        }

    def _build_completion_response(self, session: Dict) -> Dict[str, Any]:
        """Build the interview completion response."""
        msg = "🎉 Thank you for completing all sections! Type **'submit'** to finalize your interview."
        session["conversation"].append({"role": "assistant", "content": msg})
        return {
            "next_question": msg,
            "progress_percentage": 95.0,
            "current_question_number": session["total_questions"],
            "total_questions": session["total_questions"],
            "can_go_back": True,
            "phase": 8,
            "is_complete": True,
            "message": msg,
        }

    def _format_conversation(self, session: Dict) -> str:
        """Format conversation history for the LLM prompt."""
        lines = []
        for msg in session["conversation"][-20:]:  # last 20 messages
            prefix = "Interviewer" if msg["role"] == "assistant" else "Candidate"
            lines.append(f"{prefix}: {msg['content']}")
        return "\n\n".join(lines) if lines else "(No conversation yet)"

    def _get_last_ai_question(self, session: Dict) -> str:
        """Get the last question the AI asked."""
        for msg in reversed(session["conversation"]):
            if msg["role"] == "assistant":
                return msg["content"]
        return ""

    def _calc_progress(self, session: Dict) -> float:
        """Calculate interview progress percentage."""
        if session["mode"] == "ai":
            phase = session.get("current_phase", 1)
            phase_idx = PHASE_ORDER.index(phase) if phase in PHASE_ORDER else 0
            base_progress = (phase_idx / len(PHASE_ORDER)) * 100
            phase_progress = (session.get("phase_question_count", 0) /
                              max(PHASE_MIN_QUESTIONS.get(phase, 3), 1)) * (100 / len(PHASE_ORDER))
            return min(round(base_progress + phase_progress, 1), 99.0)
        else:
            answered = len(session.get("responses", {}))
            total = session.get("total_questions", 1)
            return round((answered / total) * 100, 1) if total > 0 else 0.0

    # ──────────────────────────────────────────────────────
    #  RULE-BASED FALLBACK (original behavior when no LLM)
    # ──────────────────────────────────────────────────────

    def _create_rulebased_session(self, session_id: str, role: str, email: Optional[str]) -> Dict:
        """Create a rule-based session (fallback when no LLM)."""
        questions = get_all_questions_for_role(role)
        greeting = INTERVIEW_GREETING.format(role=role, company=settings.COMPANY_NAME)

        return {
            "session_id": session_id,
            "role": role,
            "candidate_email": email,
            "mode": "rulebased",
            "current_index": 0,
            "questions": questions,
            "total_questions": len(questions),
            "questions_asked": 0,
            "responses": {},
            "collected_data": {},
            "started_at": datetime.now(timezone.utc).isoformat(),
            "last_activity": datetime.now(timezone.utc).isoformat(),
            "status": "in_progress",
            "first_question": greeting,
            "typing_test_active": False,
            "typing_test_paragraph": None,
            "typing_test_start_time": None,
            "current_phase": 1,
            "phase_question_count": 0,
            "conversation": [],
        }

    def _process_rulebased_response(self, session: Dict, answer: str) -> Dict[str, Any]:
        """Process response in rule-based mode (original predefined questions)."""
        current_index = session["current_index"]
        questions = session["questions"]

        if current_index >= len(questions):
            return self._finalize_rulebased(session)

        current_q = questions[current_index]

        # Handle special types
        if current_q["data_type"] == "typing_test":
            return self._handle_typing_test(session, answer)
        if current_q["data_type"] == "file_upload":
            return self._handle_rulebased_file(session, answer)
        if current_q["data_type"] == "choice":
            return self._handle_rulebased_choice(session, answer)

        # Skip for optional
        if answer.strip().lower() in ("skip", "none", "na", "n/a") and not current_q.get("required", True):
            session["responses"][current_q["id"]] = {
                "question": current_q["text"],
                "answer": None,
                "skipped": True,
                "answered_at": datetime.now(timezone.utc).isoformat(),
            }
            return self._advance_rulebased(session)

        # Validate
        is_valid, cleaned_value, error_msg = validate_response(current_q["data_type"], answer)
        if not is_valid:
            return {
                "next_question": f"❌ {error_msg}\n\nPlease try again:\n{current_q['text']}",
                "progress_percentage": self._calc_progress(session),
                "current_question_number": current_index + 1,
                "total_questions": session["total_questions"],
                "can_go_back": current_index > 0,
                "phase": current_q.get("phase", 1),
                "is_complete": False,
            }

        # Store
        session["responses"][current_q["id"]] = {
            "question": current_q["text"],
            "answer": cleaned_value or answer.strip(),
            "raw_answer": answer.strip(),
            "data_type": current_q["data_type"],
            "answered_at": datetime.now(timezone.utc).isoformat(),
        }
        self._store_collected_data(session, current_q, cleaned_value or answer.strip())

        return self._advance_rulebased(session)

    def _advance_rulebased(self, session: Dict) -> Dict[str, Any]:
        """Advance to next question in rule-based mode."""
        session["current_index"] += 1
        session["questions_asked"] = session["current_index"]
        idx = session["current_index"]
        questions = session["questions"]

        if idx >= len(questions):
            return self._finalize_rulebased(session)

        next_q = questions[idx]
        phase = next_q.get("phase", 1)
        session["current_phase"] = phase

        prev_phase = questions[idx - 1].get("phase", 1) if idx > 0 else 0
        transition = ""
        if phase != prev_phase and phase in PHASES:
            transition = f"\n\n📋 **Phase {phase}: {PHASES[phase]}**\n\n"

        text = f"{transition}**Question {idx + 1} of {session['total_questions']}:**\n{next_q['text']}"
        return {
            "next_question": text,
            "progress_percentage": self._calc_progress(session),
            "current_question_number": idx + 1,
            "total_questions": session["total_questions"],
            "can_go_back": idx > 0,
            "phase": phase,
            "is_complete": False,
        }

    def _finalize_rulebased(self, session: Dict) -> Dict[str, Any]:
        """Show confirmation for rule-based mode."""
        confirm = session["questions"][-1]
        return {
            "next_question": confirm["text"],
            "progress_percentage": 95.0,
            "current_question_number": session["total_questions"],
            "total_questions": session["total_questions"],
            "can_go_back": True,
            "phase": 8,
            "is_complete": False,
        }

    def _handle_rulebased_file(self, session: Dict, answer: str) -> Dict[str, Any]:
        """Handle file upload in rule-based mode."""
        if answer.strip().lower() in ("skip", "later"):
            session["responses"]["p8_resume"] = {
                "question": "Resume Upload", "answer": "Skipped",
                "skipped": True, "answered_at": datetime.now(timezone.utc).isoformat(),
            }
        else:
            session["responses"]["p8_resume"] = {
                "question": "Resume Upload", "answer": "Pending upload via API",
                "answered_at": datetime.now(timezone.utc).isoformat(),
            }
        return self._advance_rulebased(session)

    def _handle_rulebased_choice(self, session: Dict, answer: str) -> Dict[str, Any]:
        """Handle final choice in rule-based mode."""
        choice = answer.strip().lower()

        if choice in ("submit", "2", "yes"):
            self.submit_interview(session["session_id"])
            return {
                "next_question": None,
                "progress_percentage": 100.0,
                "current_question_number": session["total_questions"],
                "total_questions": session["total_questions"],
                "can_go_back": False,
                "phase": 8,
                "is_complete": True,
                "message": "🎉 Thank you for completing the interview! Your responses are being processed.",
            }

        if choice in ("review", "1"):
            review = "📋 **Your Interview Summary:**\n\n"
            for qid, resp in session["responses"].items():
                if not resp.get("skipped"):
                    review += f"**Q:** {resp['question'][:80]}...\n"
                    ans = str(resp.get('answer', 'N/A'))
                    review += f"**A:** {ans[:100]}{'...' if len(ans) > 100 else ''}\n\n"
            review += "\nType 'submit' to submit, or 'back' to make changes."
            return self._build_response(session, review, phase=8)

        if choice in ("back", "3"):
            session["current_index"] = max(0, session["current_index"] - 3)
            current_q = session["questions"][session["current_index"]]
            return {
                "next_question": f"**Question {session['current_index'] + 1}:**\n{current_q['text']}",
                "progress_percentage": self._calc_progress(session),
                "current_question_number": session["current_index"] + 1,
                "total_questions": session["total_questions"],
                "can_go_back": session["current_index"] > 0,
                "phase": current_q.get("phase", 1),
                "is_complete": False,
            }

        return self._build_response(session, "Please type 'review', 'submit', or 'back'.", phase=8)

    def _go_back_rulebased(self, session: Dict) -> Dict[str, Any]:
        """Go back in rule-based mode."""
        if session["current_index"] <= 0:
            return {"error": "Already at the first question."}

        session["current_index"] -= 1
        current_q = session["questions"][session["current_index"]]
        prev_resp = session["responses"].get(current_q["id"])

        return {
            "previous_question": f"**Question {session['current_index'] + 1} of {session['total_questions']}:**\n{current_q['text']}",
            "current_answer": prev_resp["answer"] if prev_resp else None,
            "current_question_number": session["current_index"] + 1,
        }

    def _store_collected_data(self, session: Dict, question: Dict, value: str):
        """Store collected data in rule-based mode."""
        qid = question["id"]
        data = session["collected_data"]
        mapping = {
            "p1_name": "full_name", "p1_dob": "date_of_birth", "p1_phone": "phone",
            "p1_email": "email", "p1_location": "location", "p1_linkedin": "linkedin_url",
            "p2_qualification": "qualification", "p2_field": "field_of_study",
            "p2_institution": "institution", "p2_year": "graduation_year",
            "p2_grade": "grade", "p2_certifications": "certifications",
            "p3_total_exp": "total_experience", "p3_current_role": "current_role",
            "p3_current_company": "current_company", "p3_current_duration": "current_duration",
            "p3_responsibilities": "responsibilities", "p3_prev_roles": "previous_roles",
            "p3_reason_leaving": "reason_leaving",
            "p4_last_ctc": "last_ctc", "p4_in_hand": "in_hand_salary",
            "p4_expected_ctc": "expected_ctc", "p4_notice": "notice_period",
            "p5_reason_change": "reason_for_change", "p5_career_gap": "career_gaps",
            "p5_career_goals": "career_goals", "p5_why_role": "why_this_role",
            "p5_why_company": "why_this_company",
        }
        if qid in mapping:
            data[mapping[qid]] = value


# Singleton instance
interview_engine = InterviewEngine()
