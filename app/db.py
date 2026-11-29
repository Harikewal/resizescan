"""
Production-safe Database Layer supporting MySQL (PyMySQL / MariaDB) with SQLite fallback.
All queries are strictly parameterized to prevent SQL injection.
"""

import re
import sqlite3
from pathlib import Path
from app.config import settings

try:
    import pymysql
    from pymysql.cursors import DictCursor
except ImportError:
    pymysql = None
    DictCursor = None

VALID_DB_NAME_RE = re.compile(r"^[a-zA-Z0-9_]{1,64}$")
_active_backend = "sqlite"


def _safe_mysql_db_name() -> str:
    name = settings.MYSQL_DB.strip()
    if not VALID_DB_NAME_RE.match(name):
        raise ValueError("Invalid MYSQL_DB name. Use letters, digits, and underscores only.")
    return name


def _mysql_connect(include_db: bool = True):
    if pymysql is None:
        raise RuntimeError("PyMySQL is not installed. Run: pip install -r requirements.txt")
    kwargs = {
        "host": settings.MYSQL_HOST,
        "port": settings.MYSQL_PORT,
        "user": settings.MYSQL_USER,
        "password": settings.MYSQL_PASSWORD,
        "charset": "utf8mb4",
        "connect_timeout": 4,
        "cursorclass": DictCursor,
        "autocommit": True,
    }
    if include_db:
        kwargs["database"] = _safe_mysql_db_name()
    if settings.MYSQL_SSL_CA:
        kwargs["ssl"] = {"ca": settings.MYSQL_SSL_CA}
    return pymysql.connect(**kwargs)


def _sqlite_connect() -> sqlite3.Connection:
    db_file = Path(settings.DB_PATH)
    db_file.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_file), timeout=10.0)
    conn.row_factory = sqlite3.Row
    return conn


def _init_mysql() -> None:
    db_name = _safe_mysql_db_name()
    conn = _mysql_connect(include_db=False)
    try:
        with conn.cursor() as cur:
            cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{db_name}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
    finally:
        conn.close()

    db_conn = _mysql_connect(include_db=True)
    try:
        with db_conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS contact_messages (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    name VARCHAR(100) NOT NULL,
                    email VARCHAR(150) NOT NULL,
                    message TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS payment_orders (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    order_id VARCHAR(120) UNIQUE NOT NULL,
                    plan_name VARCHAR(80) NOT NULL,
                    amount_paise INT NOT NULL,
                    status VARCHAR(32) NOT NULL DEFAULT 'created',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    name VARCHAR(100) NOT NULL,
                    email VARCHAR(150) UNIQUE NOT NULL,
                    plan VARCHAR(40) NOT NULL DEFAULT 'free',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
                """
            )
    finally:
        db_conn.close()


def _init_sqlite() -> None:
    with _sqlite_connect() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS contact_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS payment_orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id TEXT UNIQUE NOT NULL,
                plan_name TEXT NOT NULL,
                amount_paise INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'created',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                plan TEXT NOT NULL DEFAULT 'free',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        conn.commit()


def init_db() -> None:
    """Initialize configured database backend (MySQL preferred when configured/running)."""
    global _active_backend
    mode = settings.DB_BACKEND.strip().lower()

    if mode == "mysql":
        _init_mysql()
        _active_backend = "mysql"
        return

    if mode == "auto" and pymysql is not None:
        try:
            _init_mysql()
            _active_backend = "mysql"
            return
        except Exception:
            # MySQL not started yet; fall back cleanly to SQLite
            pass

    _init_sqlite()
    _active_backend = "sqlite"


def get_active_backend() -> str:
    return _active_backend


def save_contact_message(name: str, email: str, message: str) -> int:
    if _active_backend == "mysql":
        conn = _mysql_connect(include_db=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO contact_messages (name, email, message) VALUES (%s, %s, %s)",
                    (name, email, message),
                )
                return int(cur.lastrowid or 0)
        finally:
            conn.close()

    with _sqlite_connect() as conn:
        cursor = conn.execute(
            "INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)",
            (name, email, message),
        )
        conn.commit()
        return int(cursor.lastrowid or 0)


def fetch_recent_messages(limit: int = 50) -> list[dict]:
    safe_limit = max(1, min(200, int(limit)))
    if _active_backend == "mysql":
        conn = _mysql_connect(include_db=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id, name, email, message, created_at "
                    "FROM contact_messages ORDER BY id DESC LIMIT %s",
                    (safe_limit,),
                )
                return list(cur.fetchall())
        finally:
            conn.close()

    with _sqlite_connect() as conn:
        rows = conn.execute(
            "SELECT id, name, email, message, created_at "
            "FROM contact_messages ORDER BY id DESC LIMIT ?",
            (safe_limit,),
        ).fetchall()
        return [dict(r) for r in rows]
