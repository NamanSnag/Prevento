"""Authentication business logic: registration, login, Google SSO, token rotation, revocation."""

from datetime import UTC, datetime, timedelta
from typing import NoReturn
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)
from app.modules.audit.service import record_audit_event
from app.modules.auth.models import OAuthState, RefreshSession
from app.modules.auth.oauth_google import GoogleOAuthClient, GoogleOAuthError
from app.modules.auth.schemas import GoogleLoginUrlResponse, TokenPairResponse
from app.modules.identity.models import User, UserIdentity
from app.modules.identity.service import (
    get_identity_by_provider_subject,
    get_user_by_email,
    get_user_by_id,
    normalize_email,
)
from app.modules.profiles.models import UserProfile

# Dummy Argon2id hash used when login email is unknown/passwordless to normalize response timing.
_DUMMY_HASH = hash_password("health-track-dummy-timing-guard")
_OAUTH_STATE_TTL_MINUTES = 10


def _truncate_user_agent(user_agent: str | None) -> str | None:
    return user_agent[:255] if user_agent else None


def _ensure_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt


def _is_inactive_user(user: User | None) -> bool:
    return (
        user is None
        or not user.is_active
        or user.is_deleted
        or user.deleted_at is not None
    )


def _deny_inactive_account(
    db: Session,
    settings: Settings,
    *,
    event_type: str,
    user_id: UUID,
    client_ip: str | None,
) -> NoReturn:
    record_audit_event(
        db,
        settings,
        event_type=event_type,
        outcome="denied",
        actor_identifier=user_id,
        client_ip=client_ip,
        resource_type="user",
        detail_code="account_deleted",
        commit=True,
    )
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Account is inactive or scheduled for deletion.",
    )


def _issue_token_pair(
    db: Session,
    user: User,
    settings: Settings,
    *,
    family_id: UUID | None = None,
    user_agent: str | None = None,
) -> tuple[TokenPairResponse, RefreshSession]:
    now = datetime.now(UTC)
    access_token, exp = create_access_token(user.id, settings)
    raw_refresh = generate_opaque_token()
    session = RefreshSession(
        user_id=user.id,
        family_id=family_id or uuid4(),
        token_hash=hash_refresh_token(raw_refresh, settings.TOKEN_HASH_PEPPER),
        expires_at=now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        user_agent=_truncate_user_agent(user_agent),
    )
    db.add(session)
    db.flush()

    expires_in = max(1, int((exp - now).total_seconds()))
    return (
        TokenPairResponse(
            access_token=access_token,
            refresh_token=raw_refresh,
            expires_in=expires_in,
        ),
        session,
    )


def _revoke_family(db: Session, family_id: UUID, now: datetime) -> None:
    db.execute(
        update(RefreshSession)
        .where(RefreshSession.family_id == family_id, RefreshSession.revoked_at.is_(None))
        .values(revoked_at=now)
    )


def register_with_password(
    db: Session,
    settings: Settings,
    *,
    email: str,
    password: str,
    client_ip: str | None = None,
    user_agent: str | None = None,
) -> TokenPairResponse:
    normalized = normalize_email(email)
    existing = get_user_by_email(db, normalized)
    if existing is not None:
        record_audit_event(
            db,
            settings,
            event_type="auth.register",
            outcome="failure",
            actor_identifier=normalized,
            client_ip=client_ip,
            resource_type="user",
            detail_code="email_conflict",
            commit=True,
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=normalized,
        password_hash=hash_password(password),
        email_verified=False,
        is_active=True,
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        record_audit_event(
            db,
            settings,
            event_type="auth.register",
            outcome="failure",
            actor_identifier=normalized,
            client_ip=client_ip,
            resource_type="user",
            detail_code="email_conflict",
            commit=True,
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        ) from exc

    db.add(UserProfile(user_id=user.id))
    tokens, _ = _issue_token_pair(db, user, settings, user_agent=user_agent)
    record_audit_event(
        db,
        settings,
        event_type="auth.register",
        outcome="success",
        actor_identifier=user.id,
        client_ip=client_ip,
        resource_type="user",
    )
    db.commit()
    return tokens


def login_with_password(
    db: Session,
    settings: Settings,
    *,
    email: str,
    password: str,
    client_ip: str | None = None,
    user_agent: str | None = None,
) -> TokenPairResponse:
    normalized = normalize_email(email)
    user = get_user_by_email(db, normalized)
    candidate_hash = user.password_hash if (user and user.password_hash) else _DUMMY_HASH
    password_ok = verify_password(password, candidate_hash)

    if user is None or user.password_hash is None or not password_ok:
        record_audit_event(
            db,
            settings,
            event_type="auth.login",
            outcome="failure",
            actor_identifier=user.id if user else normalized,
            client_ip=client_ip,
            resource_type="session",
            detail_code="invalid_credentials",
            commit=True,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if _is_inactive_user(user):
        assert user is not None
        _deny_inactive_account(
            db, settings, event_type="auth.login", user_id=user.id, client_ip=client_ip
        )

    tokens, _ = _issue_token_pair(db, user, settings, user_agent=user_agent)
    record_audit_event(
        db,
        settings,
        event_type="auth.login",
        outcome="success",
        actor_identifier=user.id,
        client_ip=client_ip,
        resource_type="session",
    )
    db.commit()
    return tokens


def _matches_allowed_prefix(candidate: str, prefix: str) -> bool:
    if not candidate.startswith(prefix):
        return False
    if prefix.endswith(("://", "/")):
        return True
    if len(candidate) == len(prefix):
        return True
    return candidate[len(prefix)] in {"/", "?"}


def _validate_mobile_redirect_uri(app_redirect_uri: str, settings: Settings) -> str:
    candidate = app_redirect_uri.strip()
    if (
        not candidate
        or len(candidate) > 512
        or any(ch.isspace() or ord(ch) < 32 or ord(ch) == 127 for ch in candidate)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid mobile redirect URI.",
        )
    parsed = urlsplit(candidate)
    if not parsed.scheme or parsed.fragment:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid mobile redirect URI.",
        )
    if not any(
        _matches_allowed_prefix(candidate, prefix)
        for prefix in settings.ALLOWED_MOBILE_REDIRECT_PREFIXES
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Untrusted mobile redirect URI.",
        )
    return candidate


def create_google_authorization_url(
    db: Session,
    settings: Settings,
    oauth_client: GoogleOAuthClient,
    *,
    app_redirect_uri: str | None = None,
) -> GoogleLoginUrlResponse:
    """Create a single-use server-side OAuthState with PKCE verifier and return Google auth URL."""
    validated_redirect = (
        _validate_mobile_redirect_uri(app_redirect_uri, settings)
        if app_redirect_uri is not None
        else None
    )
    now = datetime.now(UTC)
    raw_state = generate_opaque_token()
    code_verifier = generate_opaque_token()
    authorization_url = oauth_client.build_authorization_url(
        settings,
        state=raw_state,
        code_verifier=code_verifier,
    )
    oauth_state = OAuthState(
        state_hash=hash_refresh_token(raw_state, settings.OAUTH_STATE_SECRET),
        code_verifier=code_verifier,
        app_redirect_uri=validated_redirect,
        expires_at=now + timedelta(minutes=_OAUTH_STATE_TTL_MINUTES),
    )
    db.add(oauth_state)
    db.commit()
    return GoogleLoginUrlResponse(authorization_url=authorization_url, state=raw_state)


def resolve_mobile_oauth_redirect(
    db: Session,
    settings: Settings,
    *,
    state: str,
    code: str | None = None,
    error: str | None = None,
) -> str:
    """Resolve an active OAuthState's validated mobile deep-link redirect target."""
    if not code and not error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing OAuth code or error parameter.",
        )

    now = datetime.now(UTC)
    state_hash = hash_refresh_token(state, settings.OAUTH_STATE_SECRET)
    oauth_state = db.scalar(select(OAuthState).where(OAuthState.state_hash == state_hash))
    if (
        oauth_state is None
        or oauth_state.consumed_at is not None
        or _ensure_utc(oauth_state.expires_at) <= now
        or not oauth_state.app_redirect_uri
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired mobile OAuth redirect state.",
        )

    base_uri = _validate_mobile_redirect_uri(oauth_state.app_redirect_uri, settings)
    parts = urlsplit(base_uri)
    params = dict(parse_qsl(parts.query, keep_blank_values=True))
    params["state"] = state
    if error:
        params["error"] = error
    elif code:
        params["code"] = code
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(params), ""))


def _consume_oauth_state(db: Session, settings: Settings, raw_state: str) -> str:
    now = datetime.now(UTC)
    state_hash = hash_refresh_token(raw_state, settings.OAUTH_STATE_SECRET)
    oauth_state = db.scalar(
        select(OAuthState).where(OAuthState.state_hash == state_hash).with_for_update()
    )
    if (
        oauth_state is None
        or oauth_state.consumed_at is not None
        or _ensure_utc(oauth_state.expires_at) <= now
    ):
        raise GoogleOAuthError("Invalid, expired, or already used OAuth state.")

    upd = db.execute(
        update(OAuthState)
        .where(OAuthState.id == oauth_state.id, OAuthState.consumed_at.is_(None))
        .values(consumed_at=now)
    )
    if upd.rowcount != 1:
        raise GoogleOAuthError("OAuth state has already been consumed.")
    code_verifier = oauth_state.code_verifier
    db.commit()
    return code_verifier


def authenticate_google_callback(
    db: Session,
    settings: Settings,
    oauth_client: GoogleOAuthClient,
    *,
    code: str,
    state: str,
    client_ip: str | None = None,
    user_agent: str | None = None,
) -> TokenPairResponse:
    try:
        code_verifier = _consume_oauth_state(db, settings, state)
        raw_id_token = oauth_client.exchange_code_for_id_token(code, code_verifier, settings)
        claims = oauth_client.verify_id_token(raw_id_token, settings)
    except GoogleOAuthError as exc:
        record_audit_event(
            db,
            settings,
            event_type="auth.google",
            outcome="failure",
            client_ip=client_ip,
            resource_type="session",
            detail_code="oauth_verification_failed",
            commit=True,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google authentication failed.",
        ) from exc

    identity = get_identity_by_provider_subject(db, "google", claims.subject)
    if identity is not None:
        user = get_user_by_id(db, identity.user_id)
        if _is_inactive_user(user):
            _deny_inactive_account(
                db,
                settings,
                event_type="auth.google",
                user_id=identity.user_id,
                client_ip=client_ip,
            )
    else:
        user = get_user_by_email(db, claims.email)
        if user is not None:
            if _is_inactive_user(user):
                _deny_inactive_account(
                    db, settings, event_type="auth.google", user_id=user.id, client_ip=client_ip
                )
            if not user.email_verified:
                record_audit_event(
                    db,
                    settings,
                    event_type="auth.google",
                    outcome="denied",
                    actor_identifier=user.id,
                    client_ip=client_ip,
                    resource_type="user",
                    detail_code="unverified_existing_account",
                    commit=True,
                )
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="An unverified account already exists for this email.",
                )
        else:
            user = User(
                email=claims.email,
                password_hash=None,
                email_verified=True,
                is_active=True,
            )
            db.add(user)
            try:
                db.flush()
            except IntegrityError as exc:
                db.rollback()
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Account creation conflicted with an existing record; please retry.",
                ) from exc
            db.add(UserProfile(user_id=user.id))

        db.add(
            UserIdentity(
                user_id=user.id,
                provider="google",
                provider_subject=claims.subject,
                email_at_link=claims.email,
            )
        )
        try:
            db.flush()
        except IntegrityError:
            db.rollback()
            existing_identity = get_identity_by_provider_subject(db, "google", claims.subject)
            if existing_identity is None:
                raise
            user = get_user_by_id(db, existing_identity.user_id)
            if _is_inactive_user(user):
                _deny_inactive_account(
                    db,
                    settings,
                    event_type="auth.google",
                    user_id=existing_identity.user_id,
                    client_ip=client_ip,
                )

    tokens, _ = _issue_token_pair(db, user, settings, user_agent=user_agent)
    record_audit_event(
        db,
        settings,
        event_type="auth.google",
        outcome="success",
        actor_identifier=user.id,
        client_ip=client_ip,
        resource_type="session",
    )
    db.commit()
    return tokens


def rotate_refresh_token(
    db: Session,
    settings: Settings,
    *,
    raw_refresh_token: str,
    client_ip: str | None = None,
    user_agent: str | None = None,
) -> TokenPairResponse:
    now = datetime.now(UTC)
    token_hash = hash_refresh_token(raw_refresh_token, settings.TOKEN_HASH_PEPPER)
    session = db.scalar(
        select(RefreshSession).where(RefreshSession.token_hash == token_hash).with_for_update()
    )

    if session is None:
        record_audit_event(
            db,
            settings,
            event_type="auth.refresh",
            outcome="failure",
            client_ip=client_ip,
            resource_type="session",
            detail_code="unknown_refresh_token",
            commit=True,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token.",
        )

    if session.revoked_at is not None or session.replaced_by_id is not None:
        _revoke_family(db, session.family_id, now)
        record_audit_event(
            db,
            settings,
            event_type="auth.refresh.reuse_detected",
            outcome="denied",
            actor_identifier=session.user_id,
            client_ip=client_ip,
            resource_type="session",
            detail_code="token_reused",
            commit=True,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has already been used or revoked.",
        )

    if _ensure_utc(session.expires_at) <= now:
        session.revoked_at = now
        record_audit_event(
            db,
            settings,
            event_type="auth.refresh",
            outcome="failure",
            actor_identifier=session.user_id,
            client_ip=client_ip,
            resource_type="session",
            detail_code="refresh_expired",
            commit=True,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token expired.",
        )

    user = get_user_by_id(db, session.user_id)
    if _is_inactive_user(user):
        _revoke_family(db, session.family_id, now)
        _deny_inactive_account(
            db, settings, event_type="auth.refresh", user_id=session.user_id, client_ip=client_ip
        )

    tokens, new_session = _issue_token_pair(
        db,
        user,
        settings,
        family_id=session.family_id,
        user_agent=user_agent,
    )
    upd = db.execute(
        update(RefreshSession)
        .where(
            RefreshSession.id == session.id,
            RefreshSession.revoked_at.is_(None),
            RefreshSession.replaced_by_id.is_(None),
        )
        .values(revoked_at=now, replaced_by_id=new_session.id)
    )
    if upd.rowcount != 1:
        db.rollback()
        _revoke_family(db, session.family_id, now)
        record_audit_event(
            db,
            settings,
            event_type="auth.refresh.reuse_detected",
            outcome="denied",
            actor_identifier=session.user_id,
            client_ip=client_ip,
            resource_type="session",
            detail_code="token_reused",
            commit=True,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has already been used or revoked.",
        )

    record_audit_event(
        db,
        settings,
        event_type="auth.refresh",
        outcome="success",
        actor_identifier=user.id,
        client_ip=client_ip,
        resource_type="session",
    )
    db.commit()
    return tokens


def revoke_single_session(
    db: Session,
    settings: Settings,
    *,
    raw_refresh_token: str,
    client_ip: str | None = None,
) -> None:
    now = datetime.now(UTC)
    token_hash = hash_refresh_token(raw_refresh_token, settings.TOKEN_HASH_PEPPER)
    session = db.scalar(select(RefreshSession).where(RefreshSession.token_hash == token_hash))
    if session is None:
        record_audit_event(
            db,
            settings,
            event_type="auth.logout",
            outcome="failure",
            client_ip=client_ip,
            resource_type="session",
            detail_code="unknown_refresh_token",
            commit=True,
        )
        return

    if session.revoked_at is None:
        session.revoked_at = now
    record_audit_event(
        db,
        settings,
        event_type="auth.logout",
        outcome="success",
        actor_identifier=session.user_id,
        client_ip=client_ip,
        resource_type="session",
    )
    db.commit()


def revoke_all_user_sessions(
    db: Session,
    settings: Settings,
    *,
    user_id: UUID,
    client_ip: str | None = None,
) -> int:
    now = datetime.now(UTC)
    result = db.execute(
        update(RefreshSession)
        .where(RefreshSession.user_id == user_id, RefreshSession.revoked_at.is_(None))
        .values(revoked_at=now)
    )
    record_audit_event(
        db,
        settings,
        event_type="auth.logout_all",
        outcome="success",
        actor_identifier=user_id,
        client_ip=client_ip,
        resource_type="session",
    )
    db.commit()
    return int(result.rowcount or 0)
