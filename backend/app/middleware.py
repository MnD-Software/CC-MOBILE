import hashlib
import hmac
import logging
from time import perf_counter, time
from uuid import uuid4

from fastapi import HTTPException
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

from .catalogue import catalogue
from .config import get_settings
from .schemas import LoginRequest

logger = logging.getLogger("cakecity.requests")

# Peer limits guard against floods across many accounts. Background refreshes
# and recovery requests must never consume password verification slots.
_AUTH_LIMITS = {
    "/v1/auth/mobile/login": ("login", 120),
    "/v1/auth/mobile/refresh": ("refresh", 180),
    "/v1/auth/mobile/logout": ("logout", 180),
    "/v1/auth/mobile/register": ("register", 20),
    "/v1/auth/mobile/code": ("request-code", 12),
    "/v1/auth/mobile/code-login": ("verify-code", 40),
    "/v1/auth/forgot-password": ("forgot", 20),
    "/v1/auth/reset-password": ("reset", 20),
}
_FAILED_LOGINS = 5
_RESERVE = """
local n = tonumber(redis.call('GET', KEYS[1]) or '0')
if n >= tonumber(ARGV[1]) then return 0 end
redis.call('INCR', KEYS[1])
if n == 0 then redis.call('EXPIRE', KEYS[1], 61) end
return 1
"""
_RELEASE = """
if tonumber(redis.call('GET', KEYS[1]) or '0') > 0 then
    return redis.call('DECR', KEYS[1])
end
return 0
"""


def _bucket(action: str, subject: str) -> tuple[str, dict[str, str]]:
    minute, elapsed = divmod(int(time()), 60)
    return f"cakecity:rate:{action}:{subject}:{minute}", {"Retry-After": str(60 - elapsed)}


async def limited_login(payload: LoginRequest):
    cache = catalogue.redis
    if cache is None:
        yield payload
        return
    from redis.exceptions import RedisError

    email = str(payload.email).lower()
    subject = hmac.digest(get_settings().jwt_secret.encode(), b"login:" + email.encode(), "sha256").hex()
    bucket, headers = _bucket("login-failed", subject)
    # Reserve before verifying so concurrent submissions cannot race the cap.
    try:
        allowed = await cache.eval(_RESERVE, 1, bucket, _FAILED_LOGINS)
    except RedisError as exc:
        raise HTTPException(503, "Service temporarily busy") from exc
    if not allowed:
        raise HTTPException(429, "Too many sign-in attempts. Please try again shortly.", headers=headers)

    failed = False
    try:
        yield payload
    except HTTPException as exc:
        failed = exc.status_code == 401
        raise
    finally:
        if not failed:
            try:
                await cache.eval(_RELEASE, 1, bucket)
            except RedisError:
                # The slot expires automatically. Preserve an already issued session.
                logger.warning("Could not release a temporary login slot")


class RequestTelemetry(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        identity = uuid4().hex
        started = perf_counter()
        response = await call_next(request)
        response.headers["X-Request-ID"] = identity
        public_read = request.method == "GET" and (request.url.path.startswith("/v1/catalogue/") or request.url.path == "/v1/content" or request.url.path.startswith("/v1/content/products/") or request.url.path.startswith("/v1/content/assets/"))
        if not public_read or response.status_code != 200:
            response.headers["Cache-Control"] = "private, no-store"
        # Route templates exclude customer ids, order keys and query strings.
        route = getattr(request.scope.get("route"), "path", "unmatched")
        logger.info("request_id=%s method=%s route=%s status=%s duration_ms=%.1f",
            identity, request.method, route, response.status_code, (perf_counter()-started)*1000)
        return response


class SharedRateLimit(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        if not catalogue.redis or not request.url.path.startswith("/v1/"):
            return await call_next(request)
        from redis.exceptions import RedisError
        # Use the authenticated token fingerprint or direct peer; never trust
        # an arbitrary client-supplied forwarded address.
        auth_route = request.url.path.startswith("/v1/auth/")
        identity = request.client.host if request.client else "unknown"
        auth = request.headers.get("authorization", "")
        if not auth_route and auth.lower().startswith("bearer "):
            import jwt
            try:
                claims = jwt.decode(auth[7:], get_settings().jwt_secret, algorithms=["HS256"])
                identity = "member:" + str(claims["sub"])
            except (jwt.PyJWTError, KeyError):
                pass
        subject = hashlib.sha256(identity.encode()).hexdigest()
        action, limit = _AUTH_LIMITS.get(request.url.path, ("auth", 20)) if auth_route else ("api", 180)
        if request.url.path == "/v1/account/email-code":
            action, limit = "email-change", 5
        bucket, headers = _bucket(action, subject)
        try:
            allowed = await catalogue.redis.eval(_RESERVE, 1, bucket, limit)
        except RedisError:
            # Auth/mutation protection fails closed; cached public reads remain
            # available during a cache outage.
            if auth_route or request.method != "GET":
                return JSONResponse({"detail": "Service temporarily busy"}, status_code=503)
            return await call_next(request)
        if not allowed:
            return JSONResponse({"detail": "Too many requests. Please try again shortly."}, status_code=429, headers=headers)
        return await call_next(request)
