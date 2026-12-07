"""Phase 2 TDD test suite: Circles, Posts/Replies/Upvotes, Reviews, and User Profiles/R2 Avatars."""

import sqlite3
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

import pytest
from fastapi.testclient import TestClient

API_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(API_ROOT / "src"))

from main import app  # noqa: E402
from utils.jwt import create_access_token  # noqa: E402


class SqliteD1Adapter:
    """Async D1Client-compatible adapter backed by in-memory sqlite3 for real SQL tests."""

    def __init__(self, conn: sqlite3.Connection) -> None:
        self.conn = conn

    async def execute(self, sql: str, params: Optional[Sequence[Any]] = None) -> Dict[str, Any]:
        cur = self.conn.execute(sql, tuple(params or []))
        rows = [dict(row) for row in cur.fetchall()]
        return {"results": rows, "success": True}

    async def first(self, sql: str, params: Optional[Sequence[Any]] = None) -> Optional[Dict[str, Any]]:
        cur = self.conn.execute(sql, tuple(params or []))
        row = cur.fetchone()
        return dict(row) if row is not None else None

    async def run(self, sql: str, params: Optional[Sequence[Any]] = None) -> Dict[str, Any]:
        self.conn.execute(sql, tuple(params or []))
        self.conn.commit()
        return {"success": True}

    async def batch(
        self,
        statements: List[Union[str, Tuple[str, Optional[Sequence[Any]]]]],
    ) -> List[Dict[str, Any]]:
        results = []
        with self.conn:
            for item in statements:
                if isinstance(item, str):
                    self.conn.execute(item)
                else:
                    sql, params = item
                    self.conn.execute(sql, tuple(params or []))
                results.append({"success": True})
        return results


class FakeR2Bucket:
    """Minimal in-memory R2 bucket stub."""

    def __init__(self) -> None:
        self.objects: Dict[str, bytes] = {}

    async def put(self, key: str, value: bytes, **_kwargs: Any) -> None:
        self.objects[key] = value


class FakeEnv:
    """Minimal Cloudflare Worker env binding for tests."""

    def __init__(self, db_adapter: SqliteD1Adapter) -> None:
        self.DB = db_adapter
        self.STORAGE = FakeR2Bucket()
        self.JWT_SECRET = "test-jwt-secret"
        self.R2_PUBLIC_BASE_URL = "https://media.wtwt.ng"


class InjectEnvASGI:
    """ASGI wrapper that injects `env` into `scope['env']` just like workerd."""

    def __init__(self, inner_app: Any, env: FakeEnv) -> None:
        self.inner_app = inner_app
        self.env = env

    async def __call__(self, scope: Dict[str, Any], receive: Any, send: Any) -> None:
        scope["env"] = self.env
        await self.inner_app(scope, receive, send)


def _setup_test_db() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:", check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")

    migrations_dir = API_ROOT / "migrations"
    for name in [
        "0001_initial_auth.sql",
        "0002_catalog.sql",
        "0003_circles.sql",
        "0004_reviews.sql",
        "0005_submissions.sql",
        "0006_watch_parties.sql",
        "0007_subscriptions.sql",
        "0008_moderation.sql",
        "seed.sql",
    ]:
        conn.executescript((migrations_dir / name).read_text(encoding="utf-8"))

    # Seed test users & a test film
    conn.execute(
        "INSERT INTO users (id, email, display_name, sub_tier, country_code, preferred_lang) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        ("user_free", "free@wtwt.ng", "Tunde Free", "free", "NG", "en"),
    )
    conn.execute(
        "INSERT INTO users (id, email, display_name, sub_tier, country_code, preferred_lang) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        ("user_other", "other@wtwt.ng", "Amaka Other", "free", "NG", "pcm"),
    )
    conn.execute(
        "INSERT INTO users (id, email, display_name, sub_tier, country_code, preferred_lang) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        ("user_prem", "prem@wtwt.ng", "Chidi Premium", "premium", "NG", "en"),
    )
    conn.execute(
        "INSERT INTO films (id, title, slug, description, format, provenance, youtube_video_id, is_published) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, 1)",
        ("film_test_1", "Danfo Midnight", "danfo-midnight", "A Lagos night short.", "short", "creative_commons", "aqz-KE-bpKQ"),
    )
    conn.commit()
    return conn


@pytest.fixture()
def ctx(monkeypatch: pytest.MonkeyPatch):
    """Provide TestClient, DB connection, and auth headers for free/other/premium users."""
    conn = _setup_test_db()
    adapter = SqliteD1Adapter(conn)
    env = FakeEnv(adapter)

    # Ensure get_db(env) returns our SqliteD1Adapter directly
    import db.d1 as d1_mod

    monkeypatch.setattr(d1_mod, "get_db", lambda _env: adapter)
    for mod_name in [
        "middleware.auth",
        "routers.circles",
        "routers.reviews",
        "routers.users",
    ]:
        if mod_name in sys.modules:
            monkeypatch.setattr(sys.modules[mod_name], "get_db", lambda _env: adapter, raising=False)

    client = TestClient(InjectEnvASGI(app, env))
    headers = {
        "free": {"Authorization": f"Bearer {create_access_token('user_free', env.JWT_SECRET)}"},
        "other": {"Authorization": f"Bearer {create_access_token('user_other', env.JWT_SECRET)}"},
        "prem": {"Authorization": f"Bearer {create_access_token('user_prem', env.JWT_SECRET)}"},
    }
    try:
        yield client, conn, headers, env
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Circles Tests
# ---------------------------------------------------------------------------


def test_circles_create_list_get_join_leave_and_free_limit(ctx) -> None:
    client, _conn, headers, _env = ctx

    # Create 4 circles as premium user
    created_ids = []
    for idx in range(4):
        resp = client.post(
            "/api/circles/",
            json={"name": f"Nollywood Circle {idx}", "description": f"Desc {idx}", "theme_genre_id": "genre_drama"},
            headers=headers["prem"],
        )
        assert resp.status_code == 201, resp.text
        data = resp.json()
        assert data["name"] == f"Nollywood Circle {idx}"
        assert data["member_count"] == 1
        assert data["created_by"] == "user_prem"
        created_ids.append(data["id"])

    # List circles
    list_resp = client.get("/api/circles/")
    assert list_resp.status_code == 200
    circles = list_resp.json()
    assert len(circles) == 4

    # Get circle by slug
    slug = circles[0]["slug"]
    get_resp = client.get(f"/api/circles/{slug}")
    assert get_resp.status_code == 200
    assert get_resp.json()["slug"] == slug

    # Free user can join up to 3 circles; 4th is rejected with 403
    for cid in created_ids[:3]:
        j = client.post(f"/api/circles/{cid}/join", headers=headers["free"])
        assert j.status_code == 200, j.text

    fourth = client.post(f"/api/circles/{created_ids[3]}/join", headers=headers["free"])
    assert fourth.status_code == 403

    # Verify member_count incremented to 2 on first circle
    c0 = client.get(f"/api/circles/{created_ids[0]}").json()
    assert c0["member_count"] == 2

    # Leave first circle -> decrements member_count back to 1
    leave = client.post(f"/api/circles/{created_ids[0]}/leave", headers=headers["free"])
    assert leave.status_code == 200
    c0_after = client.get(f"/api/circles/{created_ids[0]}").json()
    assert c0_after["member_count"] == 1


def test_circle_posts_replies_upvotes_and_reports(ctx) -> None:
    client, conn, headers, _env = ctx

    circle = client.post(
        "/api/circles/",
        json={"name": "Lagos Indie Critics", "description": "Weekly discussions"},
        headers=headers["prem"],
    ).json()
    cid = circle["id"]

    # Free user joins circle
    assert client.post(f"/api/circles/{cid}/join", headers=headers["free"]).status_code == 200

    # Create post
    post_resp = client.post(
        f"/api/circles/{cid}/posts",
        json={"title": "Best cinematography in Danfo Midnight", "body": "Loved the sodium-vapor lighting.", "attached_film_id": "film_test_1"},
        headers=headers["free"],
    )
    assert post_resp.status_code == 201, post_resp.text
    post = post_resp.json()
    pid = post["id"]
    assert post["title"] == "Best cinematography in Danfo Midnight"
    assert post["upvote_count"] == 0
    assert post["reply_count"] == 0

    # List posts
    posts_resp = client.get(f"/api/circles/{cid}/posts")
    assert posts_resp.status_code == 200
    assert len(posts_resp.json()["items"]) == 1

    # Reply to post
    rep_resp = client.post(
        f"/api/circles/{cid}/posts/{pid}/replies",
        json={"body": "Agreed, that Oshodi bridge shot was unreal!"},
        headers=headers["prem"],
    )
    assert rep_resp.status_code == 201, rep_resp.text

    # Get single post with replies
    detail = client.get(f"/api/circles/{cid}/posts/{pid}").json()
    assert detail["reply_count"] == 1
    assert len(detail["replies"]) == 1
    assert detail["replies"][0]["body"] == "Agreed, that Oshodi bridge shot was unreal!"

    # Toggle upvote on post
    up1 = client.post(f"/api/circles/{cid}/posts/{pid}/upvote", headers=headers["prem"])
    assert up1.status_code == 200
    assert up1.json()["data"]["upvote_count"] == 1

    up2 = client.post(f"/api/circles/{cid}/posts/{pid}/upvote", headers=headers["prem"])
    assert up2.status_code == 200
    assert up2.json()["data"]["upvote_count"] == 0

    # Report post
    rep = client.post(
        f"/api/circles/{cid}/posts/{pid}/report",
        json={"reason": "spam"},
        headers=headers["other"],
    )
    assert rep.status_code == 200
    row = conn.execute(
        "SELECT target_type, target_id, reason FROM content_reports WHERE target_id = ?",
        (pid,),
    ).fetchone()
    assert row is not None
    assert row["target_type"] == "post"
    assert row["reason"] == "spam"


# ---------------------------------------------------------------------------
# Reviews Tests
# ---------------------------------------------------------------------------


def test_reviews_crud_rating_recalc_and_likes(ctx) -> None:
    client, conn, headers, _env = ctx

    # Create 2 reviews from different users (4.5 and 3.5 -> avg 4.0)
    r1 = client.post(
        "/api/catalog/film_test_1/reviews",
        json={"rating": 4.5, "body": "Tight pacing and authentic Lagos dialogue.", "is_spoiler": False},
        headers=headers["free"],
    )
    assert r1.status_code == 201, r1.text
    rev1 = r1.json()
    assert rev1["rating"] == 4.5
    assert rev1["author_name"] == "Tunde Free"

    r2 = client.post(
        "/api/catalog/film_test_1/reviews",
        json={"rating": 3.5, "body": "Good effort, ending felt abrupt.", "is_spoiler": False},
        headers=headers["prem"],
    )
    assert r2.status_code == 201, r2.text

    film_row = conn.execute(
        "SELECT avg_user_rating, review_count FROM films WHERE id = ?",
        ("film_test_1",),
    ).fetchone()
    assert film_row["review_count"] == 2
    assert film_row["avg_user_rating"] == pytest.approx(4.0)

    # Duplicate review by same user -> 409 Conflict
    dup = client.post(
        "/api/catalog/film_test_1/reviews",
        json={"rating": 5.0, "body": "Second try"},
        headers=headers["free"],
    )
    assert dup.status_code == 409

    # List reviews
    listed = client.get("/api/catalog/film_test_1/reviews")
    assert listed.status_code == 200
    assert len(listed.json()) == 2

    # Non-author cannot update or delete
    forbid_put = client.put(
        f"/api/catalog/reviews/{rev1['id']}",
        json={"rating": 1.0, "body": "Hacked"},
        headers=headers["other"],
    )
    assert forbid_put.status_code == 403

    # Author updates rating from 4.5 to 5.0 -> avg becomes (5.0 + 3.5)/2 = 4.25
    upd = client.put(
        f"/api/catalog/reviews/{rev1['id']}",
        json={"rating": 5.0, "body": "On rewatch, a masterpiece."},
        headers=headers["free"],
    )
    assert upd.status_code == 200
    assert upd.json()["rating"] == 5.0
    film_row2 = conn.execute(
        "SELECT avg_user_rating, review_count FROM films WHERE id = ?",
        ("film_test_1",),
    ).fetchone()
    assert film_row2["avg_user_rating"] == pytest.approx(4.25)

    # Toggle like on review
    lk1 = client.post(f"/api/catalog/reviews/{rev1['id']}/like", headers=headers["prem"])
    assert lk1.status_code == 200
    assert lk1.json()["data"]["like_count"] == 1
    lk2 = client.post(f"/api/catalog/reviews/{rev1['id']}/like", headers=headers["prem"])
    assert lk2.status_code == 200
    assert lk2.json()["data"]["like_count"] == 0

    # Delete review -> avg becomes 3.5, count becomes 1
    delete_resp = client.delete(f"/api/catalog/reviews/{rev1['id']}", headers=headers["free"])
    assert delete_resp.status_code == 200
    film_row3 = conn.execute(
        "SELECT avg_user_rating, review_count FROM films WHERE id = ?",
        ("film_test_1",),
    ).fetchone()
    assert film_row3["review_count"] == 1
    assert film_row3["avg_user_rating"] == pytest.approx(3.5)


# ---------------------------------------------------------------------------
# Users & R2 Avatars Tests
# ---------------------------------------------------------------------------


def test_user_profile_update_avatar_upload_and_public_profile(ctx) -> None:
    client, conn, headers, _env = ctx

    # Update own profile
    upd = client.put(
        "/api/users/profile",
        json={"display_name": "Tunde Updated", "bio": "Indie cinema fan in Yaba", "country_code": "NG"},
        headers=headers["free"],
    )
    assert upd.status_code == 200, upd.text
    assert upd.json()["display_name"] == "Tunde Updated"
    assert upd.json()["bio"] == "Indie cinema fan in Yaba"

    # Generate avatar upload URL & persist avatar_r2_key + avatar_url
    av = client.post("/api/users/avatar?filename=me.webp", headers=headers["free"])
    assert av.status_code == 200, av.text
    av_data = av.json()
    assert av_data["r2_key"].startswith("avatars/user_free/")
    assert av_data["r2_key"].endswith(".webp")
    assert "public_url" in av_data

    user_row = conn.execute(
        "SELECT avatar_r2_key, avatar_url FROM users WHERE id = ?",
        ("user_free",),
    ).fetchone()
    assert user_row["avatar_r2_key"] == av_data["r2_key"]
    assert user_row["avatar_url"] == av_data["public_url"]

    # Public profile returns safe fields only (no email)
    pub = client.get("/api/users/user_free/public")
    assert pub.status_code == 200, pub.text
    pub_data = pub.json()
    assert pub_data["display_name"] == "Tunde Updated"
    assert pub_data["avatar_url"] == av_data["public_url"]
    assert "email" not in pub_data
