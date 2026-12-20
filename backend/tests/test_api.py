from datetime import date, timedelta
from io import BytesIO
from openpyxl import load_workbook
from conftest import auth_headers


def _setup_admin(client):
    res = client.get("/api/auth/setup-status")
    assert res.status_code == 200
    assert res.get_json()["needs_admin_setup"] is True

    res = client.post(
        "/api/auth/setup-admin",
        json={
            "full_name": "Primary Admin",
            "email": "admin@college.edu",
            "password": "AdminPassword123",
        },
    )
    assert res.status_code == 201
    data = res.get_json()
    assert data["user"]["role"] == "admin"

    # Setup endpoint must permanently lock after first admin
    locked = client.post(
        "/api/auth/setup-admin",
        json={"full_name": "Second", "email": "admin2@college.edu", "password": "AdminPassword123"},
    )
    assert locked.status_code == 403
    return data["token"]


def _register_student(client, idx=1):
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": f"Student {idx}",
            "email": f"student{idx}@college.edu",
            "password": "StudentPassword1",
            "prn": f"PRN202600{idx}",
            "department": "Computer Engineering" if idx % 2 == 1 else "Information Technology",
            "academic_year": "Third Year (TE)",
            "contact_number": f"987654320{idx}",
        },
    )
    assert res.status_code == 201
    return res.get_json()["token"], res.get_json()["user"]


def _make_event_payload(**overrides):
    today = date.today()
    base = {
        "title": "AI Systems Colloquium",
        "description": "Academic session on applied systems engineering.",
        "category": "Seminar",
        "event_date": (today + timedelta(days=7)).isoformat(),
        "start_time": "10:00",
        "end_time": "12:00",
        "venue": "Auditorium 1",
        "organizer": "CSE Department",
        "coordinator_name": "Prof. Sharma",
        "coordinator_contact": "9999988888",
        "max_capacity": 2,
        "registration_start_date": (today - timedelta(days=1)).isoformat(),
        "registration_end_date": (today + timedelta(days=5)).isoformat(),
        "registration_fee": 0,
        "registration_status": "Open",
        "event_status": "Upcoming",
        "requires_approval": True,
        "allow_cancellation": True,
        "certificate_requires_attendance": True,
    }
    base.update(overrides)
    return base


def test_full_event_lifecycle_and_workflows(client):
    # 1. Admin setup, login, logout
    admin_token = _setup_admin(client)
    login_res = client.post(
        "/api/auth/login",
        json={"email": "admin@college.edu", "password": "AdminPassword123"},
    )
    assert login_res.status_code == 200
    assert client.post("/api/auth/logout", headers=auth_headers(admin_token)).status_code == 200

    # Bad login fails
    assert client.post("/api/auth/login", json={"email": "admin@college.edu", "password": "wrong"}).status_code == 401

    # 2. Student accounts & RBAC restriction
    s1_token, s1 = _register_student(client, 1)
    s2_token, s2 = _register_student(client, 2)
    s3_token, s3 = _register_student(client, 3)

    # Students cannot create events, view dashboard, view reports, or export participants
    assert client.post("/api/events", json=_make_event_payload(), headers=auth_headers(s1_token)).status_code == 403
    assert client.get("/api/dashboard", headers=auth_headers(s1_token)).status_code == 403
    assert client.get("/api/reports", headers=auth_headers(s1_token)).status_code == 403

    # 3. Create event (admin)
    ev_res = client.post("/api/events", json=_make_event_payload(), headers=auth_headers(admin_token))
    assert ev_res.status_code == 201
    event_id = ev_res.get_json()["event"]["id"]

    # 4. Edit event
    upd_res = client.put(
        f"/api/events/{event_id}",
        json=_make_event_payload(venue="Hall B", max_capacity=2),
        headers=auth_headers(admin_token),
    )
    assert upd_res.status_code == 200
    assert upd_res.get_json()["event"]["venue"] == "Hall B"

    # 5. View event details
    det_res = client.get(f"/api/events/{event_id}")
    assert det_res.status_code == 200
    assert det_res.get_json()["event"]["available_seats"] == 2

    # 6. Student registration (requires approval -> Pending)
    reg1_payload = {
        "event_id": event_id,
        "student_name": s1["full_name"],
        "prn": s1["prn"],
        "student_email": s1["email"],
        "department": s1["department"],
        "academic_year": s1["academic_year"],
        "contact_number": s1["contact_number"],
    }
    r1 = client.post("/api/registrations", json=reg1_payload, headers=auth_headers(s1_token))
    assert r1.status_code == 201
    assert r1.get_json()["registration"]["status"] == "Pending"
    r1_id = r1.get_json()["registration"]["id"]

    # 7. Duplicate registration prevented
    dup = client.post("/api/registrations", json=reg1_payload, headers=auth_headers(s1_token))
    assert dup.status_code == 409

    # Student 2 registers -> seats full (capacity = 2)
    reg2_payload = {
        "event_id": event_id,
        "student_name": s2["full_name"],
        "prn": s2["prn"],
        "student_email": s2["email"],
        "department": s2["department"],
        "academic_year": s2["academic_year"],
        "contact_number": s2["contact_number"],
    }
    r2 = client.post("/api/registrations", json=reg2_payload, headers=auth_headers(s2_token))
    assert r2.status_code == 201
    r2_id = r2.get_json()["registration"]["id"]

    # 8. Capacity validation blocks student 3
    reg3_payload = {
        "event_id": event_id,
        "student_name": s3["full_name"],
        "prn": s3["prn"],
        "student_email": s3["email"],
        "department": s3["department"],
        "academic_year": s3["academic_year"],
        "contact_number": s3["contact_number"],
    }
    assert client.post("/api/registrations", json=reg3_payload, headers=auth_headers(s3_token)).status_code == 400

    # Student cannot cancel someone else's registration
    assert client.post(f"/api/registrations/{r1_id}/cancel", headers=auth_headers(s2_token)).status_code == 403

    # 9. Admin approves student 1 and rejects student 2 (frees seat for student 3)
    assert (
        client.patch(
            f"/api/registrations/{r1_id}/status",
            json={"status": "Approved"},
            headers=auth_headers(admin_token),
        ).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/registrations/{r2_id}/status",
            json={"status": "Rejected"},
            headers=auth_headers(admin_token),
        ).status_code
        == 200
    )

    # Now student 3 can register!
    r3 = client.post("/api/registrations", json=reg3_payload, headers=auth_headers(s3_token))
    assert r3.status_code == 201
    r3_id = r3.get_json()["registration"]["id"]
    client.patch(f"/api/registrations/{r3_id}/status", json={"status": "Approved"}, headers=auth_headers(admin_token))

    # 10. Participant search & filtering
    parts = client.get(
        f"/api/events/{event_id}/participants?department=Computer+Engineering&status=Approved",
        headers=auth_headers(admin_token),
    )
    assert parts.status_code == 200
    assert parts.get_json()["total"] == 2

    # 11. Attendance marking (single and bulk)
    assert (
        client.patch(
            f"/api/events/{event_id}/participants/{r1_id}/attendance",
            json={"attendance_status": "Present"},
            headers=auth_headers(admin_token),
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/events/{event_id}/participants/attendance/bulk",
            json={"registration_ids": [r3_id], "attendance_status": "Absent"},
            headers=auth_headers(admin_token),
        ).status_code
        == 200
    )

    # 12. Excel export for participants
    xlsx_res = client.get(f"/api/events/{event_id}/participants/export", headers=auth_headers(admin_token))
    assert xlsx_res.status_code == 200
    wb = load_workbook(BytesIO(xlsx_res.data))
    ws = wb.active
    assert ws.cell(row=6, column=2).value in ("Student 1", "Student 3")

    # 13. Dashboard dynamic stats
    dash = client.get("/api/dashboard", headers=auth_headers(admin_token)).get_json()
    assert dash["stats"]["total_events"] == 1
    assert dash["stats"]["upcoming_events"] == 1
    assert dash["stats"]["total_registrations"] == 2
    assert dash["stats"]["open_for_registration"] == 1

    # 14. Reports and reports Excel export
    rep = client.get("/api/reports", headers=auth_headers(admin_token)).get_json()
    assert rep["attendance_summary"]["present"] == 1
    assert rep["attendance_summary"]["absent"] == 1
    rep_xlsx = client.get("/api/reports/export", headers=auth_headers(admin_token))
    assert rep_xlsx.status_code == 200

    # 15. Certificate integration API (via X-API-Key, only Approved + Present eligible!)
    assert client.get(f"/api/certificate/events/{event_id}/eligible").status_code == 401
    cert_res = client.get(
        f"/api/certificate/events/{event_id}/eligible",
        headers={"X-API-Key": "test-cert-api-key"},
    )
    assert cert_res.status_code == 200
    cert_data = cert_res.get_json()
    assert cert_data["eligible_count"] == 1
    assert cert_data["participants"][0]["student_email"] == s1["email"]

    cert_xlsx = client.get(
        f"/api/certificate/events/{event_id}/export",
        headers={"X-API-Key": "test-cert-api-key"},
    )
    assert cert_xlsx.status_code == 200
    cwb = load_workbook(BytesIO(cert_xlsx.data))
    assert cwb.active.max_row == 2  # header + 1 eligible participant

    # 16. Delete event cascades registrations
    assert client.delete(f"/api/events/{event_id}", headers=auth_headers(admin_token)).status_code == 200
    assert client.get(f"/api/events/{event_id}").status_code == 404
    dash_after = client.get("/api/dashboard", headers=auth_headers(admin_token)).get_json()
    assert dash_after["stats"]["total_events"] == 0
    assert dash_after["stats"]["total_registrations"] == 0


def test_auto_approval_and_cancellation(client):
    admin_token = _setup_admin(client)
    s_token, s = _register_student(client, 1)

    ev_res = client.post(
        "/api/events",
        json=_make_event_payload(requires_approval=False, max_capacity=10),
        headers=auth_headers(admin_token),
    )
    event_id = ev_res.get_json()["event"]["id"]

    reg = client.post(
        "/api/registrations",
        json={
            "event_id": event_id,
            "student_name": s["full_name"],
            "prn": s["prn"],
            "student_email": s["email"],
            "department": s["department"],
            "academic_year": s["academic_year"],
            "contact_number": s["contact_number"],
        },
        headers=auth_headers(s_token),
    )
    assert reg.status_code == 201
    assert reg.get_json()["registration"]["status"] == "Approved"
    reg_id = reg.get_json()["registration"]["id"]

    # Student cancels own registration
    cancel = client.post(f"/api/registrations/{reg_id}/cancel", headers=auth_headers(s_token))
    assert cancel.status_code == 200
    assert cancel.get_json()["registration"]["status"] == "Cancelled"
    assert client.get(f"/api/events/{event_id}").get_json()["event"]["available_seats"] == 10

    # Student can re-register after cancelling
    re_reg = client.post(
        "/api/registrations",
        json={
            "event_id": event_id,
            "student_name": s["full_name"],
            "prn": s["prn"],
            "student_email": s["email"],
            "department": s["department"],
            "academic_year": s["academic_year"],
            "contact_number": s["contact_number"],
        },
        headers=auth_headers(s_token),
    )
    assert re_reg.status_code == 201
    assert re_reg.get_json()["registration"]["status"] == "Approved"


def test_coordinator_management_and_settings(client):
    admin_token = _setup_admin(client)

    # Save configurable college settings
    s_res = client.put(
        "/api/settings",
        json={
            "app_name": "Campus Events",
            "institution_name": "Demo Institute of Technology",
            "departments": ["Computer", "IT"],
            "categories": ["Workshop", "Seminar"],
            "academic_years": ["FE", "SE", "TE", "BE"],
        },
        headers=auth_headers(admin_token),
    )
    assert s_res.status_code == 200
    pub = client.get("/api/settings/public").get_json()
    assert pub["departments"] == ["Computer", "IT"]

    # Create coordinator with portal login
    c_res = client.post(
        "/api/coordinators",
        json={
            "full_name": "Coordinator A",
            "email": "coord@college.edu",
            "contact_number": "9876543210",
            "department": "Computer",
            "designation": "Lecturer",
            "create_login": True,
            "portal_password": "CoordPassword1",
        },
        headers=auth_headers(admin_token),
    )
    assert c_res.status_code == 201
    coord_id = c_res.get_json()["coordinator"]["id"]

    # Coordinator can log in and create an event, cannot edit admin settings
    c_login = client.post("/api/auth/login", json={"email": "coord@college.edu", "password": "CoordPassword1"})
    assert c_login.status_code == 200
    c_token = c_login.get_json()["token"]
    assert client.put("/api/settings", json={"app_name": "Hacked"}, headers=auth_headers(c_token)).status_code == 403

    ev_res = client.post("/api/events", json=_make_event_payload(), headers=auth_headers(c_token))
    assert ev_res.status_code == 201
    ev_id = ev_res.get_json()["event"]["id"]

    assign = client.post(
        "/api/coordinators/assign",
        json={"event_id": ev_id, "coordinator_id": coord_id},
        headers=auth_headers(admin_token),
    )
    assert assign.status_code == 200
    assert assign.get_json()["event"]["coordinator_id"] == coord_id
