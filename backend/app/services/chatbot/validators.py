"""
Response validation rules for interview data extraction.
Combines regex-based validation with LLM-powered natural language understanding.
"""

import re
from datetime import datetime
from typing import Optional, Tuple


# Known disposable email domains (subset)
DISPOSABLE_DOMAINS = {
    "mailinator.com", "guerrillamail.com", "tempmail.com", "throwaway.email",
    "yopmail.com", "trashmail.com", "sharklasers.com", "10minutemail.com",
}


def validate_name(value: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """Validate full name: alphabets + spaces, 2-50 characters."""
    cleaned = value.strip()
    if not cleaned:
        return False, None, "Please provide your full name."
    if not re.match(r"^[a-zA-Z\s.'-]{2,50}$", cleaned):
        return False, None, "Name should contain only letters (2-50 characters). No numbers or special characters."
    return True, cleaned.title(), None


def validate_date_of_birth(value: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """Validate DOB: age must be 18-65."""
    cleaned = value.strip()
    formats = ["%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d", "%d %B %Y", "%B %d, %Y"]

    parsed_date = None
    for fmt in formats:
        try:
            parsed_date = datetime.strptime(cleaned, fmt)
            break
        except ValueError:
            continue

    if not parsed_date:
        # Try to extract just a year if they said "I'm 25 years old"
        age_match = re.search(r"(\d{1,2})\s*(?:years?\s*old|yrs?)", cleaned, re.IGNORECASE)
        if age_match:
            age = int(age_match.group(1))
            if 18 <= age <= 65:
                return True, f"Age: {age}", None
            else:
                return False, None, f"Age must be between 18 and 65. You mentioned {age}."
        return False, None, "Please provide your date of birth in DD/MM/YYYY format."

    today = datetime.now()
    age = today.year - parsed_date.year
    if (today.month, today.day) < (parsed_date.month, parsed_date.day):
        age -= 1

    if age < 18:
        return False, None, "You must be at least 18 years old."
    if age > 65:
        return False, None, "Age cannot exceed 65 years."

    return True, parsed_date.strftime("%d/%m/%Y"), None


def validate_phone(value: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """Validate Indian phone number: 10 digits, starts with 6-9."""
    cleaned = re.sub(r"[\s\-\+\(\)]", "", value.strip())

    # Remove country code if present
    if cleaned.startswith("91") and len(cleaned) == 12:
        cleaned = cleaned[2:]
    elif cleaned.startswith("091"):
        cleaned = cleaned[3:]

    if not re.match(r"^[6-9]\d{9}$", cleaned):
        return False, None, "Please provide a valid 10-digit Indian mobile number (starting with 6-9)."

    formatted = f"+91-{cleaned}"
    return True, formatted, None


def validate_email(value: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """Validate email format and block disposable domains."""
    cleaned = value.strip().lower()
    pattern = r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$"

    if not re.match(pattern, cleaned):
        return False, None, "Please provide a valid email address (e.g., name@example.com)."

    domain = cleaned.split("@")[1]
    if domain in DISPOSABLE_DOMAINS:
        return False, None, "Please use a permanent email address (disposable emails are not accepted)."

    return True, cleaned, None


def validate_location(value: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """Validate location: should contain city/state info."""
    cleaned = value.strip()
    if len(cleaned) < 2:
        return False, None, "Please provide your current city and state."
    return True, cleaned, None


def validate_url(value: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """Validate LinkedIn URL or other optional URLs."""
    cleaned = value.strip().lower()
    if cleaned in ("skip", "none", "na", "n/a", ""):
        return True, None, None

    if "linkedin.com" not in cleaned and not cleaned.startswith("http"):
        return False, None, "Please provide a valid LinkedIn URL (e.g., https://linkedin.com/in/yourprofile) or type 'skip'."
    return True, cleaned, None


def validate_qualification(value: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """Validate educational qualification."""
    cleaned = value.strip().lower()
    valid_quals = {
        "ssc": "SSC", "10th": "SSC",
        "hsc": "HSC", "12th": "HSC",
        "diploma": "Diploma",
        "bachelor": "Bachelor's", "bachelors": "Bachelor's", "bachelor's": "Bachelor's",
        "btech": "Bachelor's", "b.tech": "Bachelor's", "bsc": "Bachelor's", "bcom": "Bachelor's",
        "ba": "Bachelor's", "be": "Bachelor's", "b.e": "Bachelor's", "bba": "Bachelor's",
        "master": "Master's", "masters": "Master's", "master's": "Master's",
        "mtech": "Master's", "m.tech": "Master's", "msc": "Master's", "mba": "Master's",
        "mcom": "Master's", "ma": "Master's",
        "phd": "PhD", "doctorate": "PhD", "ph.d": "PhD",
    }

    for key, val in valid_quals.items():
        if key in cleaned:
            return True, val, None

    return True, cleaned.title(), None


def validate_year(value: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """Validate graduation year."""
    cleaned = re.sub(r"[^\d]", "", value.strip())
    if not cleaned:
        return False, None, "Please provide a valid graduation year."

    year = int(cleaned)
    current_year = datetime.now().year

    if year < 1970 or year > current_year + 5:
        return False, None, f"Graduation year should be between 1970 and {current_year + 5}."
    return True, str(year), None


def validate_grade(value: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """Validate percentage or CGPA."""
    cleaned = value.strip().lower()

    # Check for percentage
    pct_match = re.search(r"(\d+\.?\d*)\s*%?", cleaned)
    if pct_match:
        grade = float(pct_match.group(1))
        if grade <= 10:
            # Probably CGPA
            return True, f"{grade} CGPA", None
        elif grade <= 100:
            return True, f"{grade}%", None

    return False, None, "Please provide your grade as a percentage (0-100) or CGPA (0-10)."


def validate_experience_years(value: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """Validate years of experience."""
    cleaned = value.strip().lower()

    # Try to extract number
    num_match = re.search(r"(\d+\.?\d*)", cleaned)
    if num_match:
        years = float(num_match.group(1))
        if 0 <= years <= 50:
            return True, str(years), None
        return False, None, "Experience should be between 0 and 50 years."

    if any(word in cleaned for word in ["fresher", "fresh", "none", "no experience", "0"]):
        return True, "0", None

    return False, None, "Please provide your total years of experience as a number."


def validate_salary(value: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """Validate salary/CTC values."""
    cleaned = value.strip().lower()

    # Remove common units
    cleaned_num = re.sub(r"[₹,\s]", "", cleaned)
    cleaned_num = re.sub(r"(lpa|lakhs?|lacs?|per annum|pa|inr|rs\.?|rupees?)", "", cleaned_num, flags=re.IGNORECASE).strip()

    # Handle "lakh" notation
    lakh_match = re.search(r"(\d+\.?\d*)\s*(lakh|lac|l)", cleaned, re.IGNORECASE)
    if lakh_match:
        amount = float(lakh_match.group(1)) * 100000
        return True, str(amount), None

    try:
        amount = float(cleaned_num)
        if amount < 0:
            return False, None, "Salary cannot be negative."
        if amount > 100000000:  # 10 crore
            return False, None, "Please verify: this seems too high."
        return True, str(amount), None
    except ValueError:
        return False, None, "Please provide the amount as a number (e.g., '8 lakhs' or '800000')."


def validate_notice_period(value: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """Validate notice period."""
    cleaned = value.strip().lower()

    if "negotiable" in cleaned:
        return True, "negotiable", None
    if "immediate" in cleaned or cleaned == "0":
        return True, "0", None

    num_match = re.search(r"(\d+)", cleaned)
    if num_match:
        days = int(num_match.group(1))
        if 0 <= days <= 180:
            return True, str(days), None
        return False, None, "Notice period should be between 0 and 180 days."

    return False, None, "Please provide notice period in days (e.g., 30, 60, 90) or 'negotiable'."


def validate_long_text(value: str, min_chars: int = 50) -> Tuple[bool, Optional[str], Optional[str]]:
    """Validate free-text responses with minimum length."""
    cleaned = value.strip()
    if len(cleaned) < min_chars:
        return False, None, f"Please provide a more detailed response (at least {min_chars} characters). Currently: {len(cleaned)} characters."
    return True, cleaned, None


# ─────────────── VALIDATOR DISPATCH ───────────────

VALIDATORS = {
    "name": validate_name,
    "date": validate_date_of_birth,
    "phone": validate_phone,
    "email": validate_email,
    "location": validate_location,
    "url": validate_url,
    "qualification": validate_qualification,
    "year": validate_year,
    "grade": validate_grade,
    "experience_years": validate_experience_years,
    "salary": validate_salary,
    "notice_period": validate_notice_period,
    "text": lambda v: (True, v.strip(), None) if v.strip() else (False, None, "Please provide a response."),
    "long_text": validate_long_text,
    "work_history": lambda v: (True, v.strip(), None) if v.strip() else (False, None, "Please describe your work history."),
    "list": lambda v: (True, v.strip(), None),
    "duration": lambda v: (True, v.strip(), None) if v.strip() else (False, None, "Please provide the duration."),
    "typing_test": lambda v: (True, v.strip().lower(), None),
    "file_upload": lambda v: (True, v.strip().lower(), None),
    "choice": lambda v: (True, v.strip().lower(), None),
}


def validate_response(data_type: str, value: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """
    Validate a response based on its expected data type.
    Returns: (is_valid, cleaned_value, error_message)
    """
    validator = VALIDATORS.get(data_type, VALIDATORS["text"])
    return validator(value)
