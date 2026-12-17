"""API and WebSocket smoke tests for ResizeScan."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "healthy"
    assert "db_backend" in payload


def test_home_and_security_headers():
    response = client.get("/")
    assert response.status_code == 200
    assert response.headers["X-Frame-Options"] == "DENY"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert "Content-Security-Policy" in response.headers


def test_tool_page_and_not_found():
    ok_resp = client.get("/tools/ssc-photo-resizer")
    assert ok_resp.status_code == 200

    missing_resp = client.get("/tools/does-not-exist")
    assert missing_resp.status_code == 404


def test_sitemap_xml():
    response = client.get("/sitemap.xml")
    assert response.status_code == 200
    assert "application/xml" in response.headers["content-type"]
    assert "<urlset" in response.text


def test_contact_validation_rejects_invalid_input():
    response = client.post(
        "/contact",
        data={
            "name": "A",
            "email": "not-an-email",
            "message": "hi",
            "topic": "General Feedback",
        },
        headers={"Origin": "http://testserver"},
    )
    assert response.status_code == 400


def test_websocket_chat():
    with client.websocket_connect("/ws/chat") as ws:
        greeting = ws.receive_json()
        assert "reply" in greeting

        ws.send_json({"message": "ssc photo size"})
        reply = ws.receive_json()
        assert "reply" in reply
        assert len(reply["reply"]) > 0
