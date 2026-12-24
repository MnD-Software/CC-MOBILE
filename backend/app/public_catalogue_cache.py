"""Bounded, per-worker cache for public catalogue payloads and cake images only."""

import json
from collections import OrderedDict
from threading import Lock
from time import monotonic
from weakref import WeakKeyDictionary

from sqlalchemy import Text, case, cast, func, select

from .commerce_models import AppMedia, AppProduct


class _PublicCache:
    def __init__(self):
        self.lock = Lock()
        self.photos = OrderedDict()
        self.photo_bytes = 0
        self.payloads = OrderedDict()
        self.payload_bytes = 0


_engines = WeakKeyDictionary()
_lock = Lock()
_PHOTO_LIMIT = 16 * 1024 * 1024
_JSON_LIMIT = 4 * 1024 * 1024


def _cache(db):
    engine = db.get_bind()
    with _lock:
        if engine not in _engines:
            _engines[engine] = _PublicCache()
        return _engines[engine]


def public_image(db, *, source=None, identity=None):
    # Only the two public app-media routes use this. Never cache customer photos.
    cache = _cache(db)
    key = (source, identity)
    with cache.lock:
        hit = cache.photos.get(key)
        if hit and hit[0] > monotonic():
            cache.photos.move_to_end(key)
            return hit[1]
    match = AppMedia.source_url == source if source is not None else AppMedia.id == identity
    row = db.execute(select(AppMedia.mime, AppMedia.data).where(match)).first()
    if row is None:
        return None
    photo = (row.mime, row.data)
    if 0 < len(row.data) <= _PHOTO_LIMIT // 4:
        with cache.lock:
            old = cache.photos.pop(key, None)
            if old:
                cache.photo_bytes -= len(old[1][1])
            cache.photos[key] = (monotonic() + 900, photo)
            cache.photo_bytes += len(row.data)
            while cache.photo_bytes > _PHOTO_LIMIT or len(cache.photos) > 512:
                _, (_, removed) = cache.photos.popitem(last=False)
                cache.photo_bytes -= len(removed[1])
    return photo


def browse_rows(db, query):
    """Read current rows and stock in one statement, skipping unchanged heavy JSON.

    The database computes a content identifier over its own JSON representation.
    This also handles imports that replace payloads without bumping a revision.
    No ORM sessions or mutable ORM instances are shared between requests.
    """
    if db.get_bind().dialect.name != "postgresql":
        return db.scalars(query)
    return _conditional_rows(db, query)


def _conditional_rows(db, query):
    cache = _cache(db)
    with cache.lock:
        known = dict(cache.payloads)
    document = cast(AppProduct.payload, Text)
    stamp = func.md5(document)
    missing = case((stamp.in_(list(known)), None), else_=document) if known else document
    columns = [col for col in AppProduct.__table__.columns if col.name != "payload"]
    statement = query.with_only_columns(*columns, stamp.label("stamp"), missing.label("document"))
    for row in db.execute(statement).mappings():
        token, raw = row["stamp"], row["document"]
        if raw is None:
            raw = known[token]
        elif len(raw) <= 128 * 1024:
            with cache.lock:
                if token not in cache.payloads:
                    cache.payloads[token] = raw
                    cache.payload_bytes += len(raw.encode("utf-8"))
                while cache.payload_bytes > _JSON_LIMIT or len(cache.payloads) > 1024:
                    _, removed = cache.payloads.popitem(last=False)
                    cache.payload_bytes -= len(removed.encode("utf-8"))
        yield AppProduct(**{col.name: row[col.name] for col in columns}, payload=json.loads(raw))
