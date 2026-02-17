"""Resume/Document Parser Service — Extracts text from PDF and DOCX files."""
import os
import logging
from typing import Optional

logger = logging.getLogger(__name__)


async def parse_resume(file_path: str) -> dict:
    """Parse a resume file (PDF or DOCX) and extract structured data."""
    ext = os.path.splitext(file_path)[1].lower()
    text = ""

    try:
        if ext == ".pdf":
            text = _parse_pdf(file_path)
        elif ext in (".docx", ".doc"):
            text = _parse_docx(file_path)
        else:
            raise ValueError(f"Unsupported file type: {ext}")
    except Exception as e:
        logger.error(f"Failed to parse resume {file_path}: {e}")
        return {"raw_text": "", "error": str(e)}

    extracted = _extract_sections(text)
    extracted["raw_text"] = text
    extracted["file_path"] = file_path
    extracted["file_type"] = ext
    return extracted


def _parse_pdf(file_path: str) -> str:
    """Extract text from a PDF file using pdfplumber."""
    try:
        import pdfplumber
    except ImportError:
        logger.warning("pdfplumber not installed — pip install pdfplumber")
        return ""

    text_parts = []
    with pdfplumber.open(file_path) as pdf:
        for page in pdf.pages:
            page_text = page.extract_text()
            if page_text:
                text_parts.append(page_text)
    return "\n".join(text_parts)


def _parse_docx(file_path: str) -> str:
    """Extract text from a DOCX file using python-docx."""
    try:
        from docx import Document
    except ImportError:
        logger.warning("python-docx not installed — pip install python-docx")
        return ""

    doc = Document(file_path)
    return "\n".join(para.text for para in doc.paragraphs if para.text.strip())


def _extract_sections(text: str) -> dict:
    """Extract common resume sections using keyword matching."""
    import re

    sections: dict = {
        "name": None, "email": None, "phone": None,
        "skills": [], "education_text": "", "experience_text": "",
        "summary": "",
    }

    # Email
    email_match = re.search(r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}', text)
    if email_match:
        sections["email"] = email_match.group()

    # Phone (Indian + international)
    phone_match = re.search(r'(?:\+91[\s-]?)?(?:\d[\s-]?){10}', text)
    if phone_match:
        sections["phone"] = re.sub(r'\s|-', '', phone_match.group())

    # Name — usually first non-empty line
    lines = [l.strip() for l in text.split('\n') if l.strip()]
    if lines:
        first_line = lines[0]
        if len(first_line.split()) <= 5 and not re.search(r'@|http|www|\d{5,}', first_line):
            sections["name"] = first_line

    # Skills — look for skills section
    skills_pattern = re.search(
        r'(?:skills|technical skills|core competencies|technologies)[:\s]*\n?(.*?)(?:\n\n|\n[A-Z])',
        text, re.IGNORECASE | re.DOTALL
    )
    if skills_pattern:
        raw_skills = skills_pattern.group(1)
        skills = [s.strip() for s in re.split(r'[,\n•|·]', raw_skills) if s.strip() and len(s.strip()) > 1]
        sections["skills"] = skills[:20]

    # Education section
    edu_pattern = re.search(
        r'(?:education|academic|qualification)[:\s]*\n?(.*?)(?:\n\n|\n(?:experience|work|project|skill))',
        text, re.IGNORECASE | re.DOTALL
    )
    if edu_pattern:
        sections["education_text"] = edu_pattern.group(1).strip()

    # Experience section
    exp_pattern = re.search(
        r'(?:experience|work history|employment)[:\s]*\n?(.*?)(?:\n\n|\n(?:education|skill|project|certif))',
        text, re.IGNORECASE | re.DOTALL
    )
    if exp_pattern:
        sections["experience_text"] = exp_pattern.group(1).strip()

    # Summary
    summary_pattern = re.search(
        r'(?:summary|objective|profile|about)[:\s]*\n?(.*?)(?:\n\n|\n(?:experience|education|skill))',
        text, re.IGNORECASE | re.DOTALL
    )
    if summary_pattern:
        sections["summary"] = summary_pattern.group(1).strip()[:500]

    return sections


async def parse_resume_with_llm(file_path: str, llm_client=None) -> dict:
    """Enhanced parsing using LLM for better structure extraction."""
    basic = await parse_resume(file_path)

    if not llm_client or not basic.get("raw_text"):
        return basic

    try:
        from app.services.chatbot.prompts import RESUME_PARSING_PROMPT
        prompt = RESUME_PARSING_PROMPT.format(resume_text=basic["raw_text"][:4000])
        response = await llm_client.ainvoke(prompt)
        import json
        llm_data = json.loads(response.content)
        basic.update({k: v for k, v in llm_data.items() if v})
    except Exception as e:
        logger.warning(f"LLM resume parsing failed, using basic extraction: {e}")

    return basic
