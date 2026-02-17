"""
Interview question banks organized by phase and role.
"""

from typing import List, Dict

# ─────────────── PHASE DEFINITIONS ───────────────

PHASES = {
    1: "Personal Information",
    2: "Educational Background",
    3: "Work Experience",
    4: "Compensation Details",
    5: "Career Stability & Motivation",
    6: "Role-Specific Questions",
    7: "Skills Assessment",
    8: "Document Upload",
}

# ─────────────── CORE QUESTIONS BY PHASE ───────────────

PHASE_QUESTIONS: Dict[int, List[Dict]] = {
    1: [
        {"id": "p1_name", "text": "What is your full name?", "data_type": "name", "required": True},
        {"id": "p1_dob", "text": "What is your date of birth? (DD/MM/YYYY)", "data_type": "date", "required": True},
        {"id": "p1_phone", "text": "What is your contact number? (10-digit mobile number)", "data_type": "phone", "required": True},
        {"id": "p1_email", "text": "What is your email address?", "data_type": "email", "required": True},
        {"id": "p1_location", "text": "What is your current location? (City, State)", "data_type": "location", "required": True},
        {"id": "p1_linkedin", "text": "Do you have a LinkedIn profile URL? (Optional — type 'skip' to skip)", "data_type": "url", "required": False},
    ],
    2: [
        {"id": "p2_qualification", "text": "What is your highest qualification? (e.g., SSC, HSC, Diploma, Bachelor's, Master's, PhD)", "data_type": "qualification", "required": True},
        {"id": "p2_field", "text": "What was your field of study or specialization?", "data_type": "text", "required": True},
        {"id": "p2_institution", "text": "Which institution or university did you attend?", "data_type": "text", "required": True},
        {"id": "p2_year", "text": "What was your year of graduation?", "data_type": "year", "required": True},
        {"id": "p2_grade", "text": "What was your percentage or CGPA? (e.g., 85% or 8.5 CGPA)", "data_type": "grade", "required": True},
        {"id": "p2_certifications", "text": "Do you have any additional certifications? (List them, or type 'none')", "data_type": "list", "required": False},
    ],
    3: [
        {"id": "p3_total_exp", "text": "How many years of total work experience do you have?", "data_type": "experience_years", "required": True},
        {"id": "p3_current_role", "text": "What is your current or most recent job title?", "data_type": "text", "required": True},
        {"id": "p3_current_company", "text": "Which company are you currently working at (or most recently worked at)?", "data_type": "text", "required": True},
        {"id": "p3_current_duration", "text": "How long have you been in this role? (e.g., 'Jan 2022 to present' or '2 years 3 months')", "data_type": "duration", "required": True},
        {"id": "p3_responsibilities", "text": "What are your key responsibilities in this role? (Please provide details, minimum 50 characters)", "data_type": "long_text", "required": True},
        {"id": "p3_prev_roles", "text": "Tell me about your previous roles. For each role, mention: job title, company, duration, and key responsibilities. (Type 'none' if this is your first job)", "data_type": "work_history", "required": False},
        {"id": "p3_reason_leaving", "text": "What is your reason for leaving your current/last position?", "data_type": "text", "required": True},
    ],
    4: [
        {"id": "p4_last_ctc", "text": "What is your current or last annual CTC (Cost to Company) in INR?", "data_type": "salary", "required": True},
        {"id": "p4_in_hand", "text": "What is your current monthly in-hand salary in INR?", "data_type": "salary", "required": True},
        {"id": "p4_expected_ctc", "text": "What is your expected annual CTC in INR?", "data_type": "salary", "required": True},
        {"id": "p4_notice", "text": "What is your notice period? (e.g., 0, 15, 30, 60, 90 days, or 'negotiable')", "data_type": "notice_period", "required": True},
    ],
    5: [
        {"id": "p5_reason_change", "text": "What is your primary reason for looking for a job change? (e.g., growth, compensation, work-life balance, location, layoff, other)", "data_type": "text", "required": True},
        {"id": "p5_career_gap", "text": "Do you have any career gaps longer than 3 months? If yes, please explain. (Type 'no' if none)", "data_type": "text", "required": True},
        {"id": "p5_career_goals", "text": "What are your long-term career goals? (Please provide a detailed answer, minimum 100 characters)", "data_type": "long_text", "required": True},
        {"id": "p5_why_role", "text": "Why are you interested in this specific role? (Please provide a detailed answer)", "data_type": "long_text", "required": True},
        {"id": "p5_why_company", "text": "Why do you want to work at our company? (Please share your thoughts)", "data_type": "long_text", "required": True},
    ],
    7: [
        {"id": "p7_typing", "text": "⌨️ **Typing Speed Test**\n\nWe'd like to assess your typing speed. Please type the following paragraph as accurately and quickly as possible when ready.\n\n(Type 'ready' to begin the 60-second typing test, or 'skip' to skip)", "data_type": "typing_test", "required": False},
    ],
    8: [
        {"id": "p8_resume", "text": "📎 **Document Upload**\n\nPlease upload your resume (PDF, DOC, or DOCX format, max 5MB).\n\n(Type 'upload' to trigger upload, or 'skip' if you'd like to skip for now)", "data_type": "file_upload", "required": False},
        {"id": "p8_confirm", "text": "✅ **Interview Summary**\n\nThank you for completing the interview! Would you like to:\n1. **Review** your answers before submitting\n2. **Submit** your interview now\n3. **Go back** and change any answers\n\nPlease type your choice (review/submit/back):", "data_type": "choice", "required": True},
    ],
}


# ─────────────── ROLE-SPECIFIC QUESTIONS ───────────────

ROLE_QUESTIONS: Dict[str, List[Dict]] = {
    "software_developer": [
        {"id": "r_sd_1", "text": "Which programming languages are you proficient in? List them with your experience level (beginner/intermediate/expert).", "type": "text"},
        {"id": "r_sd_2", "text": "What frameworks and technologies have you worked with? (e.g., React, Django, Spring Boot, etc.)", "type": "text"},
        {"id": "r_sd_3", "text": "Describe a challenging technical problem you solved recently. What was your approach?", "type": "long_text"},
        {"id": "r_sd_4", "text": "How familiar are you with version control (Git)? Describe your typical workflow.", "type": "text"},
        {"id": "r_sd_5", "text": "Have you worked with databases? Which ones, and what was your experience with query optimization?", "type": "text"},
        {"id": "r_sd_6", "text": "What is your approach to writing clean, maintainable code? Give an example.", "type": "long_text"},
        {"id": "r_sd_7", "text": "Have you worked in Agile/Scrum environments? Describe your experience.", "type": "text"},
    ],
    "marketing": [
        {"id": "r_mk_1", "text": "Describe a marketing campaign you planned and executed. What were the results?", "type": "long_text"},
        {"id": "r_mk_2", "text": "Which marketing tools and platforms are you experienced with? (e.g., Google Ads, HubSpot, Mailchimp)", "type": "text"},
        {"id": "r_mk_3", "text": "How do you measure the success of a marketing campaign? What KPIs do you track?", "type": "text"},
        {"id": "r_mk_4", "text": "What is your experience with SEO and content marketing?", "type": "text"},
        {"id": "r_mk_5", "text": "How would you plan a product launch campaign with a limited budget?", "type": "long_text"},
    ],
    "sales": [
        {"id": "r_sl_1", "text": "What was your highest sales target achieved? Provide numbers if possible.", "type": "text"},
        {"id": "r_sl_2", "text": "Which CRM tools have you used? (e.g., Salesforce, HubSpot, Zoho)", "type": "text"},
        {"id": "r_sl_3", "text": "Describe a difficult negotiation you handled. What was the outcome?", "type": "long_text"},
        {"id": "r_sl_4", "text": "How do you handle rejection and maintain motivation in sales?", "type": "text"},
        {"id": "r_sl_5", "text": "What is your approach to lead generation and prospecting?", "type": "text"},
    ],
    "data_analyst": [
        {"id": "r_da_1", "text": "Rate your proficiency in SQL. Can you write complex queries with joins, CTEs, and window functions?", "type": "text"},
        {"id": "r_da_2", "text": "What data visualization tools are you experienced with? (e.g., Tableau, Power BI, Matplotlib)", "type": "text"},
        {"id": "r_da_3", "text": "Describe a data analysis project you worked on. What insights did you uncover?", "type": "long_text"},
        {"id": "r_da_4", "text": "How proficient are you in Excel? Do you use pivot tables, VLOOKUP, and macros?", "type": "text"},
        {"id": "r_da_5", "text": "Have you worked with Python or R for data analysis? Describe your experience.", "type": "text"},
    ],
    "hr": [
        {"id": "r_hr_1", "text": "What HR processes are you most experienced with? (recruitment, onboarding, payroll, etc.)", "type": "text"},
        {"id": "r_hr_2", "text": "What HRIS or HR tools have you used? (e.g., Workday, BambooHR, SAP HR)", "type": "text"},
        {"id": "r_hr_3", "text": "How do you handle employee conflicts or grievances?", "type": "long_text"},
        {"id": "r_hr_4", "text": "Describe your experience with talent acquisition and sourcing strategies.", "type": "text"},
        {"id": "r_hr_5", "text": "How do you ensure compliance with labor laws and company policies?", "type": "text"},
    ],
    "default": [
        {"id": "r_def_1", "text": "What specific skills do you bring to this role?", "type": "text"},
        {"id": "r_def_2", "text": "Describe a significant achievement from your career that is relevant to this position.", "type": "long_text"},
        {"id": "r_def_3", "text": "How do you handle tight deadlines and pressure at work?", "type": "text"},
        {"id": "r_def_4", "text": "Describe your teamwork style. Give an example of a successful team project.", "type": "long_text"},
        {"id": "r_def_5", "text": "Where do you see yourself in 3-5 years in relation to this role?", "type": "text"},
    ],
}


# ─────────────── TYPING TEST PARAGRAPHS ───────────────

TYPING_TEST_PARAGRAPHS = [
    "The quick brown fox jumps over the lazy dog. This classic sentence contains every letter of the English alphabet and has been used for typing practice for many years. Good typing speed and accuracy are valuable skills in today's digital workplace. Many employers consider keyboard proficiency as an essential requirement for office-based positions. Regular practice can significantly improve both speed and accuracy over time. The average typing speed for most people is around forty words per minute, while professional typists can easily exceed eighty words per minute with high accuracy.",

    "Technology has transformed the modern workplace in countless ways. From cloud computing to artificial intelligence, businesses are leveraging digital tools to improve productivity and streamline operations. Remote work has become increasingly common, requiring employees to be proficient with various communication and collaboration platforms. The ability to adapt to new technologies is now considered a critical skill for career advancement. Companies invest heavily in digital transformation to stay competitive in today's fast-paced market environment.",

    "Effective communication is the cornerstone of professional success. Whether you are writing an email, presenting to a team, or negotiating with a client, clear and concise communication can make the difference between success and failure. Active listening, empathy, and the ability to articulate complex ideas in simple terms are highly valued skills across all industries. In the digital age, written communication has become even more important as remote teams rely heavily on text-based interactions.",

    "Project management requires a combination of technical skills and soft skills. A good project manager must be able to plan effectively, allocate resources wisely, and communicate clearly with all stakeholders. Time management, risk assessment, and problem-solving are essential competencies. The use of project management tools and methodologies like Agile and Scrum has become standard practice in many organizations, enabling teams to deliver high-quality results within tight deadlines and budget constraints.",

    "Data-driven decision making has become a fundamental practice in modern business. Organizations collect vast amounts of data from various sources and use analytics tools to extract meaningful insights. Understanding data visualization, statistical analysis, and basic programming concepts can significantly enhance your value as a professional. The ability to interpret data and translate it into actionable recommendations is a skill that is increasingly in demand across all departments and industries.",
]


def get_role_questions(role: str) -> List[Dict]:
    """Get role-specific questions. Falls back to default if role not found."""
    role_key = role.lower().replace(" ", "_").replace("-", "_")
    return ROLE_QUESTIONS.get(role_key, ROLE_QUESTIONS["default"])


def get_all_questions_for_role(role: str) -> List[Dict]:
    """Get the complete question set for an interview: core phases + role-specific."""
    all_questions = []

    # Add phases 1-5
    for phase in range(1, 6):
        for q in PHASE_QUESTIONS[phase]:
            all_questions.append({**q, "phase": phase})

    # Add phase 6: role-specific
    for q in get_role_questions(role):
        all_questions.append({
            "id": q["id"],
            "text": q["text"],
            "data_type": q.get("type", "text"),
            "required": True,
            "phase": 6,
        })

    # Add phases 7-8
    for phase in [7, 8]:
        for q in PHASE_QUESTIONS[phase]:
            all_questions.append({**q, "phase": phase})

    return all_questions


def get_total_questions(role: str) -> int:
    """Get total number of questions for a role."""
    return len(get_all_questions_for_role(role))
