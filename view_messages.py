"""Local CLI helper to read contact messages from the active database (MySQL or SQLite)."""

from app.db import fetch_recent_messages, get_active_backend, init_db


def main() -> None:
    init_db()
    print(f"Active database backend: {get_active_backend()}")
    rows = fetch_recent_messages(limit=50)

    if not rows:
        print("No contact messages saved yet.")
        return

    for r in rows:
        print(f"#{r['id']} | {r['created_at']} | {r['name']} <{r['email']}>")
        print(f"   {r['message']}\n")


if __name__ == "__main__":
    main()
