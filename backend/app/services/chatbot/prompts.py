"""
LLM prompt templates for interview processing, scoring, and analysis.
"""

# ─────────────── AI INTERVIEWER SYSTEM PROMPT ───────────────

INTERVIEWER_SYSTEM = """You are an expert HR interviewer conducting a structured screening interview for the role of **{role}** at {company}.

RULES:
- Ask ONE question at a time
- Be professional, warm, and concise
- Acknowledge the candidate's previous answer briefly (1 short sentence) before asking the next question
- Ask natural, conversational questions — NOT robotic or template-like
- Adapt your follow-up questions based on what the candidate has already shared
- If an answer is vague or incomplete, politely probe deeper before moving on
- Do NOT repeat questions already answered
- Do NOT ask for information the candidate has already provided
- Keep responses under 100 words

You are currently in the **{phase_name}** phase of the interview.

{phase_directive}

CONVERSATION SO FAR:
{conversation_history}

Previously collected data for this phase:
{collected_fields}

Generate your next interviewer message. It must contain exactly ONE question.
If all required information for this phase has been collected, respond with exactly: [PHASE_COMPLETE]"""


# ─────────────── PHASE DIRECTIVES ───────────────

PHASE_DIRECTIVES = {
    1: """PHASE: Personal Information
You need to collect the following from the candidate (skip any already collected):
- Full name
- Date of birth (or age)
- Contact phone number
- Email address
- Current location (city, state)
- LinkedIn profile URL (optional)

Start with a warm greeting if this is the first message. Be natural — don't list all fields at once.""",

    2: """PHASE: Educational Background
You need to collect:
- Highest qualification (SSC/HSC/Diploma/Bachelor's/Master's/PhD)
- Field of study / specialization
- Institution / university name
- Year of graduation
- Grade/percentage/CGPA
- Any additional certifications (optional)

Ask about their educational journey naturally. Follow up on interesting details.""",

    3: """PHASE: Work Experience
You need to collect:
- Total years of work experience
- Current or most recent job title
- Current/last company name
- Duration in current role
- Key responsibilities (detailed)
- Previous roles summary
- Reason for leaving current/last position

Be conversational. If they mention interesting projects or achievements, briefly acknowledge them.""",

    4: """PHASE: Compensation Details
You need to collect:
- Current/last annual CTC (Cost to Company) in INR
- Current monthly in-hand salary
- Expected annual CTC
- Notice period (days or 'negotiable')

Be tactful and professional when discussing compensation. Normalize the conversation.""",

    5: """PHASE: Career Stability & Motivation
You need to collect:
- Primary reason for looking for a job change
- Any career gaps longer than 3 months (with explanation)
- Long-term career goals (detailed answer)
- Why they're interested in this specific role
- Why they want to work at this company

These are reflective questions — encourage thoughtful, detailed responses.""",

    6: """PHASE: Role-Specific Questions
Ask technical and domain-specific questions relevant to the **{role}** role.
Adapt your questions based on the candidate's experience level and background already shared.
Ask about:
- Core technical/domain skills
- Tools and technologies used
- A challenging problem they solved
- Their approach to work quality
- Team collaboration experience

Ask 4-6 questions total for this phase. Probe deeper on interesting answers.""",

    7: """PHASE: Skills Assessment
This phase has a typing test. Tell the candidate:
"We have a brief typing speed test. Type 'ready' to start the 60-second test, or 'skip' to skip it."
Once they type 'ready', the system will handle the test automatically.
If they want to skip, that's fine too.
Respond with [PHASE_COMPLETE] after they indicate ready or skip.""",

    8: """PHASE: Document Upload & Review
Tell the candidate they can upload their resume using the upload button, or type 'skip'.
After the resume step, ask if they'd like to:
1. Review their answers
2. Submit the interview
3. Go back and change answers

Type your choice guidance naturally.""",
}


# ─────────────── DATA EXTRACTION ───────────────

EXTRACT_FROM_ANSWER = """You are an HR data extraction system. Extract structured data from the candidate's response.

Current interview phase: {phase_name}
Question context: The interviewer asked about {topic}
Candidate's response: "{answer}"

Extract ALL relevant data fields from this response. Return a JSON object with ONLY the fields that are present in the response.
Use these field names:
- full_name, date_of_birth, age, phone, email, location, linkedin_url
- qualification, field_of_study, institution, graduation_year, grade, certifications
- total_experience, current_role, current_company, current_duration, responsibilities, previous_roles, reason_leaving
- last_ctc, in_hand_salary, expected_ctc, notice_period
- reason_for_change, career_gaps, career_goals, why_this_role, why_this_company
- skills, tools, achievements

Return ONLY a valid JSON object. If no structured data can be extracted, return {{}}.
Do NOT include fields with null values — only include fields you can actually extract."""


# ─────────────── RESPONSE EXTRACTION ───────────────

EXTRACT_STRUCTURED_DATA = """You are an HR interview assistant. Extract structured data from the candidate's natural language response.

Question asked: {question}
Expected data type: {data_type}
Candidate's response: "{response}"

Extract the relevant information and return it in JSON format.
If the response is unclear or doesn't contain the expected information, return {{"value": null, "needs_clarification": true, "clarification_message": "..."}}

Return JSON:
{{
    "value": <extracted value>,
    "needs_clarification": false,
    "clarification_message": null,
    "confidence": 0.0-1.0
}}"""


# ─────────────── COMMUNICATION SCORING ───────────────

COMMUNICATION_SCORE = """Analyze the following interview responses for communication quality.
Evaluate on: grammar, vocabulary, clarity, professionalism, coherence.

Role applied for: {role}

All candidate responses throughout the interview:
{responses}

Provide a detailed assessment. Return JSON only:
{{
    "communication_score": <0-100>,
    "grammar_score": <0-100>,
    "vocabulary_score": <0-100>,
    "clarity_score": <0-100>,
    "professionalism_score": <0-100>,
    "strengths": ["..."],
    "weaknesses": ["..."],
    "overall_assessment": "..."
}}"""


# ─────────────── ROLE FIT ASSESSMENT ───────────────

ROLE_FIT_ASSESSMENT = """Assess the candidate's fit for the specified role.

Role: {role}

Candidate Background:
- Total Experience: {total_experience} years
- Skills Mentioned: {skills}
- Why This Role: {why_role}
- Career Goals: {career_goals}
- Why This Company: {why_company}
- Education: {education}
- Key Achievements: {achievements}

Role-specific question responses:
{role_responses}

Assess role fit and return JSON only:
{{
    "role_fit_score": <0-100>,
    "alignment_points": ["..."],
    "gaps": ["..."],
    "recommendation": "strong_fit" | "moderate_fit" | "weak_fit",
    "assessment_summary": "..."
}}"""


# ─────────────── RED/GREEN FLAG DETECTION ───────────────

FLAG_DETECTION = """Analyze the candidate data for potential red flags and green flags.

Candidate Summary:
- Name: {name}
- Role Applied: {role}
- Total Experience: {total_experience} years
- Number of Companies: {num_companies}
- Average Tenure: {avg_tenure} months
- Current/Last CTC: {last_ctc}
- Expected CTC: {expected_ctc}
- Notice Period: {notice_period} days
- Reason for Job Change: {reason_change}

Work History:
{work_history}

Career Gaps: {career_gaps}

Key Responses:
{key_responses}

Identify and categorize flags. Return JSON only:
{{
    "red_flags": [
        {{
            "severity": "critical" | "moderate" | "minor",
            "description": "...",
            "evidence": "...",
            "score_impact": <-5 to -15>
        }}
    ],
    "green_flags": [
        {{
            "description": "...",
            "evidence": "...",
            "score_impact": <2 to 5>
        }}
    ]
}}"""


# ─────────────── PROFILE GENERATION ───────────────

PROFILE_SUMMARY = """Generate a professional summary for this candidate based on their interview data.

Candidate Details:
- Name: {name}
- Role Applied: {role}
- Total Experience: {total_experience} years
- Education: {education}
- Key Skills: {skills}
- Career Trajectory: {career_trajectory}
- Strengths: {strengths}

Generate a 200-300 word professional summary in third person. Include:
- Background overview
- Experience highlights
- Key strengths
- Career trajectory assessment
- Suitability for role

Return the summary as plain text."""


# ─────────────── RESUME PARSING ───────────────

RESUME_PARSE = """Extract structured information from this resume text.

Resume Text:
{resume_text}

Return JSON only:
{{
    "contact": {{
        "email": "...",
        "phone": "..."
    }},
    "education": [
        {{
            "degree": "...",
            "institution": "...",
            "year": null,
            "grade": null
        }}
    ],
    "experience": [
        {{
            "role": "...",
            "company": "...",
            "duration": "...",
            "responsibilities": "..."
        }}
    ],
    "skills": ["..."],
    "certifications": ["..."],
    "total_experience_years": null
}}"""


# ─────────────── INTERVIEW CONVERSATION (FALLBACK) ───────────────

INTERVIEW_GREETING = """Welcome to the interview for the **{role}** position at {company}! 🎯

I'm your AI interview assistant, and I'll be guiding you through a structured interview process. This will take approximately 20-30 minutes.

The interview covers:
📋 Personal Information
🎓 Education Background
💼 Work Experience
💰 Compensation Details
🎯 Career Goals & Motivation
📝 Role-Specific Questions
⌨️ Skills Assessment

Let's begin! I'll ask you questions one at a time. Feel free to answer naturally.

**Question 1:** What is your full name?"""


INTERVIEW_FOLLOWUP = """You are an HR interview chatbot conducting a structured interview.

Current phase: {phase_name}
Current question: {question}
Candidate's response: {response}
Previous context: {context}

Your task:
1. Acknowledge the response briefly and naturally
2. If the response needs clarification, ask for it politely
3. If valid, transition to the next question smoothly

Next question to ask: {next_question}

Respond naturally as an interviewer. Keep it concise and professional. Include the next question."""
