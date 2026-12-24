import hashlib

from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import Session

from app.commerce_models import AppMedia, AppProduct
from app import public_catalogue_cache as cache


def test_repeat_browse_skips_large_json_and_rechecks_live_fields():
    engine = create_engine("sqlite://")
    AppProduct.__table__.create(engine)
    with Session(engine) as db:
        db.connection().connection.driver_connection.create_function(
            "md5", 1, lambda s: hashlib.md5(s.encode(), usedforsecurity=False).hexdigest()
        )
        cake = AppProduct(id=1, slug="mocha", payload={"name": "Mocha", "description": "x" * 10000},
                          enabled=True, allocation=10, price_minor=10000)
        db.add(cake)
        db.commit()
        query = select(AppProduct).where(AppProduct.enabled.is_(True))

        def browse():
            return list(cache._conditional_rows(db, query))

        first = browse()[0]
        first.payload["name"] = "Local mutation"
        cake.sold = 3
        cake.price_minor = 12000
        db.commit()
        transferred = []

        def measure(conn, cursor, statement, parameters, context, executemany):
            if " AS document" in statement:
                transferred.extend(row[-1] for row in conn.connection.driver_connection.execute(statement, parameters))

        event.listen(engine, "after_cursor_execute", measure)
        second = browse()[0]
        assert transferred == [None]
        assert (second.payload["name"], second.sold, second.price_minor) == ("Mocha", 3, 12000)
        cake.payload = {"name": "New name"}
        db.commit()
        assert browse()[0].payload == {"name": "New name"}
        assert "New name" in transferred[-1]
        cake.enabled = False
        db.commit()
        assert not browse()


def test_public_image_hit_expiry_and_memory_bound(monkeypatch):
    engine = create_engine("sqlite://")
    AppMedia.__table__.create(engine)
    now = 10
    monkeypatch.setattr(cache, "monotonic", lambda: now)
    monkeypatch.setattr(cache, "_PHOTO_LIMIT", 16)
    with Session(engine) as db:
        db.add_all(AppMedia(id=str(i), source_url=f"source-{i}", mime="image/webp", data=b"cake") for i in range(6))
        db.commit()
        reads = []
        event.listen(engine, "after_cursor_execute", lambda *args: reads.append(1))
        assert cache.public_image(db, identity="1") == ("image/webp", b"cake")
        assert cache.public_image(db, identity="1") == ("image/webp", b"cake")
        assert len(reads) == 1
        now += 901
        assert cache.public_image(db, identity="1") == ("image/webp", b"cake")
        assert len(reads) == 2
        for i in range(6):
            assert cache.public_image(db, source=f"source-{i}")[1] == b"cake"
        assert cache._cache(db).photo_bytes <= 16
        assert cache.public_image(db, identity="missing") is None
