import re
from datetime import date

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
TIME_REGEX = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")

VALID_EVENT_STATUSES = {"Upcoming", "Ongoing", "Completed", "Cancelled"}
VALID_REGISTRATION_OPEN_STATUSES = {"Open", "Closed"}
VALID_REGISTRATION_STATUSES = {"Pending", "Approved", "Rejected", "Cancelled"}
VALID_ATTENDANCE_STATUSES = {"Not Marked", "Present", "Absent"}


def is_valid_email(value: str) -> bool:
    return bool(value and EMAIL_REGEX.match(value.strip()))


def is_valid_time(value: str) -> bool:
    return bool(value and TIME_REGEX.match(value.strip()))


def parse_iso_date(value: str, field_label: str) -> tuple[date | None, str | None]:
    if not value:
        return None, f"{field_label} is required."
    try:
        return date.fromisoformat(str(value).strip()[:10]), None
    except ValueError:
        return None, f"{field_label} must be a valid date (YYYY-MM-DD)."


def clean_str(value, max_len: int | None = None) -> str:
    text = str(value or "").strip()
    if max_len is not None:
        return text[:max_len]
    return text


def validate_event_payload(data: dict, partial: bool = False) -> tuple[dict, dict]:
    errors = {}
    cleaned = {}

    def req_str(key: str, label: str, max_len: int = 200):
        if partial and key not in data:
            return
        val = clean_str(data.get(key), max_len)
        if not val:
            errors[key] = f"{label} is required."
        else:
            cleaned[key] = val

    req_str("title", "Event name", 200)
    req_str("description", "Event description", 5000)
    req_str("category", "Event category", 100)
    req_str("venue", "Venue / location", 200)
    req_str("organizer", "Event organizer", 150)
    req_str("coordinator_name", "Coordinator name", 150)
    req_str("coordinator_contact", "Coordinator contact", 120)

    if not partial or "event_date" in data:
        d, err = parse_iso_date(data.get("event_date"), "Event date")
        if err:
            errors["event_date"] = err
        else:
            cleaned["event_date"] = d

    if not partial or "registration_start_date" in data:
        d, err = parse_iso_date(data.get("registration_start_date"), "Registration start date")
        if err:
            errors["registration_start_date"] = err
        else:
            cleaned["registration_start_date"] = d

    if not partial or "registration_end_date" in data:
        d, err = parse_iso_date(data.get("registration_end_date"), "Registration end date")
        if err:
            errors["registration_end_date"] = err
        else:
            cleaned["registration_end_date"] = d

    if not partial or "start_time" in data:
        st = clean_str(data.get("start_time"), 20)
        if not is_valid_time(st):
            errors["start_time"] = "Start time must be in HH:MM (24-hour) format."
        else:
            cleaned["start_time"] = st

    if not partial or "end_time" in data:
        et = clean_str(data.get("end_time"), 20)
        if not is_valid_time(et):
            errors["end_time"] = "End time must be in HH:MM (24-hour) format."
        else:
            cleaned["end_time"] = et

    if "start_time" in cleaned and "end_time" in cleaned:
        if cleaned["end_time"] <= cleaned["start_time"]:
            errors["end_time"] = "End time must be later than start time."

    if "registration_start_date" in cleaned and "registration_end_date" in cleaned:
        if cleaned["registration_end_date"] < cleaned["registration_start_date"]:
            errors["registration_end_date"] = "Registration end date cannot be before start date."

    if not partial or "max_capacity" in data:
        try:
            cap = int(data.get("max_capacity"))
            if cap < 1:
                errors["max_capacity"] = "Maximum capacity must be at least 1."
            else:
                cleaned["max_capacity"] = cap
        except (TypeError, ValueError):
            errors["max_capacity"] = "Maximum capacity must be a valid whole number."

    if "registration_fee" in data:
        raw_fee = data.get("registration_fee")
        if raw_fee in (None, ""):
            cleaned["registration_fee"] = 0.0
        else:
            try:
                fee = float(raw_fee)
                if fee < 0:
                    errors["registration_fee"] = "Registration fee cannot be negative."
                else:
                    cleaned["registration_fee"] = round(fee, 2)
            except (TypeError, ValueError):
                errors["registration_fee"] = "Registration fee must be a valid number."
    elif not partial:
        cleaned["registration_fee"] = 0.0

    if "registration_status" in data:
        rs = clean_str(data.get("registration_status"))
        if rs not in VALID_REGISTRATION_OPEN_STATUSES:
            errors["registration_status"] = "Registration status must be Open or Closed."
        else:
            cleaned["registration_status"] = rs
    elif not partial:
        cleaned["registration_status"] = "Open"

    if "event_status" in data:
        es = clean_str(data.get("event_status"))
        if es not in VALID_EVENT_STATUSES:
            errors["event_status"] = "Event status must be Upcoming, Ongoing, Completed, or Cancelled."
        else:
            cleaned["event_status"] = es
    elif not partial:
        cleaned["event_status"] = "Upcoming"

    for bool_field, default_val in [
        ("requires_approval", False),
        ("allow_cancellation", True),
        ("certificate_requires_attendance", True),
    ]:
        if bool_field in data:
            val = data.get(bool_field)
            if isinstance(val, bool):
                cleaned[bool_field] = val
            else:
                cleaned[bool_field] = str(val).lower() in ("true", "1", "yes", "on")
        elif not partial:
            cleaned[bool_field] = default_val

    if "coordinator_id" in data:
        cid = data.get("coordinator_id")
        if cid in (None, "", "null"):
            cleaned["coordinator_id"] = None
        else:
            try:
                cleaned["coordinator_id"] = int(cid)
            except (TypeError, ValueError):
                errors["coordinator_id"] = "Invalid coordinator selection."

    return cleaned, errors


def validate_registration_payload(data: dict) -> tuple[dict, dict]:
    errors = {}
    cleaned = {}

    for key, label, max_len in [
        ("student_name", "Student full name", 150),
        ("prn", "PRN / Student ID", 60),
        ("department", "Department", 120),
        ("academic_year", "Academic year / class", 60),
        ("contact_number", "Contact number", 30),
    ]:
        val = clean_str(data.get(key), max_len)
        if not val:
            errors[key] = f"{label} is required."
        else:
            cleaned[key] = val

    email = clean_str(data.get("student_email"), 150).lower()
    if not is_valid_email(email):
        errors["student_email"] = "A valid college email address is required."
    else:
        cleaned["student_email"] = email

    if "contact_number" in cleaned:
        digits = re.sub(r"\D", "", cleaned["contact_number"])
        if len(digits) < 7 or len(digits) > 15:
            errors["contact_number"] = "Please enter a valid contact number."

    if "prn" in cleaned:
        cleaned["prn"] = cleaned["prn"].upper()

    return cleaned, errors
