from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..db.database import get_db
from .. import models, schemas
from ..services.auth_utils import create_access_token, is_user_in_quiet_hours
import uuid
import bcrypt
import datetime
import logging
import os

logger = logging.getLogger(__name__)
router = APIRouter()

WELCOME_MESSAGE_CONTENT = (
    "Bienvenue sur HomiChat.\n\n"
    "Vous rejoignez un espace de messagerie conçu pour le calme, la confidentialité et la communication intentionnelle (Slow Communication).\n\n"
    "Voici les modes d'échange à votre disposition :\n"
    "1. Messages Différés : Programmez la date et l'heure de visibilité d'un message afin d'écrire librement sans interrompre le repos ou la concentration de vos proches.\n"
    "2. Messages Éphémères : Définissez une durée de vie (5s à 24h) qui ne démarre qu'au moment où votre destinataire lit le message, puis s'efface définitivement.\n"
    "3. Messages Cachés : Envoyez un message flouté qui ne se dévoile qu'après une action volontaire du lecteur.\n"
    "4. Mode Anonyme : Masquez votre identité sur un message ponctuel pour vous exprimer librement.\n"
    "5. Mini-Jeux au tour par tour : Lancez une partie de Morpion, Puissance 4, Pierre-Papier-Ciseaux ou Mot Mystère directement dans la conversation.\n\n"
    "Rendez-vous dans Paramètres pour configurer vos heures de quiétude, vos préférences de confidentialité et votre confort de lecture.\n\n"
    "— L'Administration HomiChat"
)


def get_configured_admin_username() -> str:
    return (os.getenv("ADMIN_USERNAME") or "admin").strip() or "admin"


def is_user_admin(user: models.User | None) -> bool:
    if not user:
        return False
    return bool(
        getattr(user, "is_admin", False)
        or user.username == get_configured_admin_username()
        or user.username == "admin"
    )


def maybe_reset_database_once(db: Session) -> bool:
    """
    One-shot database purge controlled by DB_RESET_TOKEN environment variable.
    If DB_RESET_TOKEN is non-empty and differs from system_meta['last_db_reset_token'],
    wipes all existing publications, reactions, messages, chats, and users ONCE,
    records the token in system_meta so subsequent Render restarts/wake-ups never wipe again,
    and lets ensure_admin_account() recreate the clean Admin account right after.
    """
    reset_token = (os.getenv("DB_RESET_TOKEN") or "").strip()
    if not reset_token:
        return False

    meta = (
        db.query(models.SystemMeta)
        .filter(models.SystemMeta.key == "last_db_reset_token")
        .first()
    )
    if meta and meta.value == reset_token:
        return False

    logger.warning(f"[HomiChat] Running one-time full database purge for DB_RESET_TOKEN='{reset_token}'...")

    # Delete all rows in strict foreign-key dependency order (safe on PostgreSQL & SQLite)
    db.query(models.PublicationReaction).delete(synchronize_session=False)
    db.query(models.Publication).delete(synchronize_session=False)
    db.query(models.Message).filter(models.Message.reply_to_id.isnot(None)).update(
        {"reply_to_id": None}, synchronize_session=False
    )
    db.query(models.Message).delete(synchronize_session=False)
    db.query(models.ChatMember).delete(synchronize_session=False)
    db.query(models.Chat).delete(synchronize_session=False)
    db.query(models.User).delete(synchronize_session=False)

    now = datetime.datetime.utcnow()
    if meta:
        meta.value = reset_token
        meta.updated_at = now
    else:
        db.add(
            models.SystemMeta(
                key="last_db_reset_token",
                value=reset_token,
                updated_at=now,
            )
        )

    db.commit()
    logger.warning(f"[HomiChat] Full database purge complete for DB_RESET_TOKEN='{reset_token}'.")
    return True


def ensure_admin_account(db: Session) -> models.User:
    """
    Creates or synchronizes the official Admin account from environment variables
    (ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FULL_NAME, ADMIN_BIO, ADMIN_AVATAR_URL).
    """
    target_username = get_configured_admin_username()
    target_email = (os.getenv("ADMIN_EMAIL") or "admin@homichat.app").strip().lower() or "admin@homichat.app"
    env_password = os.getenv("ADMIN_PASSWORD") or os.getenv("ADMIN_INITIAL_PASSWORD")
    target_full_name = (os.getenv("ADMIN_FULL_NAME") or "Administration HomiChat").strip() or "Administration HomiChat"
    target_bio = (os.getenv("ADMIN_BIO") or "Compte officiel d'accompagnement et d'annonces.").strip()
    target_avatar = (os.getenv("ADMIN_AVATAR_URL") or "").strip()

    admin_user = (
        db.query(models.User).filter(models.User.is_admin == True).first()
        or db.query(models.User).filter(models.User.username == target_username).first()
        or db.query(models.User).filter(models.User.email == target_email).first()
        or db.query(models.User).filter(models.User.username == "admin").first()
    )

    if not admin_user:
        initial_pwd = env_password or "admin_royal_gold_homichat_pwd_2026"
        hashed = bcrypt.hashpw(initial_pwd.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        admin_user = models.User(
            id=str(uuid.uuid4()),
            username=target_username,
            email=target_email,
            full_name=target_full_name,
            bio=target_bio,
            hashed_password=hashed,
            avatar_url=target_avatar or f"https://api.dicebear.com/7.x/bottts/png?seed={target_username}",
            is_admin=True,
            is_banned=False,
        )
        db.add(admin_user)
        db.commit()
        db.refresh(admin_user)
        return admin_user

    dirty = False
    if not getattr(admin_user, "is_admin", False):
        admin_user.is_admin = True
        dirty = True
    if admin_user.is_banned:
        admin_user.is_banned = False
        dirty = True

    if os.getenv("ADMIN_USERNAME") and admin_user.username != target_username:
        conflict = (
            db.query(models.User)
            .filter(models.User.username == target_username, models.User.id != admin_user.id)
            .first()
        )
        if not conflict:
            admin_user.username = target_username
            dirty = True

    if os.getenv("ADMIN_EMAIL") and admin_user.email != target_email:
        conflict = (
            db.query(models.User)
            .filter(models.User.email == target_email, models.User.id != admin_user.id)
            .first()
        )
        if not conflict:
            admin_user.email = target_email
            dirty = True

    if os.getenv("ADMIN_FULL_NAME") and admin_user.full_name != target_full_name:
        admin_user.full_name = target_full_name
        dirty = True

    if os.getenv("ADMIN_BIO") and admin_user.bio != target_bio:
        admin_user.bio = target_bio
        dirty = True

    if target_avatar and admin_user.avatar_url != target_avatar:
        admin_user.avatar_url = target_avatar
        dirty = True

    if env_password and not bcrypt.checkpw(env_password.encode("utf-8"), admin_user.hashed_password.encode("utf-8")):
        admin_user.hashed_password = bcrypt.hashpw(env_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        dirty = True

    if dirty:
        db.commit()
        db.refresh(admin_user)

    return admin_user


def send_welcome_message(db: Session, new_user: models.User):
    admin_user = ensure_admin_account(db)

    if new_user.id == admin_user.id:
        return

    chat_ids_admin = {
        m.chat_id for m in db.query(models.ChatMember).filter(models.ChatMember.user_id == admin_user.id).all()
    }
    chat_ids_user = {
        m.chat_id for m in db.query(models.ChatMember).filter(models.ChatMember.user_id == new_user.id).all()
    }
    common_ids = chat_ids_admin.intersection(chat_ids_user)

    existing_chat = None
    if common_ids:
        existing_chat = (
            db.query(models.Chat)
            .filter(models.Chat.id.in_(list(common_ids)), models.Chat.type == "private")
            .first()
        )

    if not existing_chat:
        existing_chat = models.Chat(
            id=str(uuid.uuid4()),
            type="private",
            name=None,
            avatar_url=None,
            status="accepted",
        )
        db.add(existing_chat)
        db.commit()

        member_admin = models.ChatMember(
            id=str(uuid.uuid4()),
            chat_id=existing_chat.id,
            user_id=admin_user.id,
            role="admin",
        )
        member_user = models.ChatMember(
            id=str(uuid.uuid4()),
            chat_id=existing_chat.id,
            user_id=new_user.id,
            role="member",
        )
        db.add(member_admin)
        db.add(member_user)
        db.commit()

    welcome_msg_exists = (
        db.query(models.Message)
        .filter(
            models.Message.chat_id == existing_chat.id,
            models.Message.sender_id == admin_user.id,
        )
        .first()
    )

    if not welcome_msg_exists:
        welcome_msg = models.Message(
            id=str(uuid.uuid4()),
            chat_id=existing_chat.id,
            sender_id=admin_user.id,
            content=WELCOME_MESSAGE_CONTENT,
            type="normal",
            is_anonymous=False,
            ttl=None,
            reaction=None,
            reactions_json="{}",
            is_read=False,
            visible_at=None,
            created_at=datetime.datetime.utcnow(),
            expires_at=None,
        )
        db.add(welcome_msg)
        db.commit()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))


def get_password_hash(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def serialize_user_out(user: models.User, is_online: bool = False) -> dict:
    data = schemas.UserOut.model_validate(user).model_dump()
    data["is_admin"] = is_user_admin(user)
    data["is_online"] = is_online if getattr(user, "show_online_status", True) else False
    data["is_in_quiet_hours"] = is_user_in_quiet_hours(user)
    return data


@router.post("/register")
def register(user: schemas.UserCreate, db: Session = Depends(get_db)):
    if len(user.password) < 6:
        raise HTTPException(status_code=400, detail="Le mot de passe doit contenir au moins 6 caractères")

    clean_username = user.username.strip()
    clean_email = user.email.strip().lower()
    if not clean_username:
        raise HTTPException(status_code=400, detail="Nom d'utilisateur invalide")

    db_user = (
        db.query(models.User)
        .filter((models.User.username == clean_username) | (models.User.email == clean_email))
        .first()
    )
    if db_user:
        raise HTTPException(status_code=400, detail="Ce nom d'utilisateur ou cet email est déjà utilisé")

    avatar = user.avatar_url or f"https://api.dicebear.com/7.x/adventurer/png?seed={clean_username}"
    if "api.dicebear.com" in avatar and "/svg?" in avatar:
        avatar = avatar.replace("/svg?", "/png?")

    new_user = models.User(
        id=str(uuid.uuid4()),
        username=clean_username,
        email=clean_email,
        full_name=user.full_name.strip(),
        hashed_password=get_password_hash(user.password),
        avatar_url=avatar,
        bio="",
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    try:
        send_welcome_message(db, new_user)
    except Exception as e:
        print(f"Error sending welcome message: {e}")

    token = create_access_token(data={"sub": new_user.id, "username": new_user.username})

    return {
        "token": token,
        "user": serialize_user_out(new_user, is_online=True),
    }


@router.post("/login")
def login(creds: schemas.UserLogin, db: Session = Depends(get_db)):
    ident = creds.identifier.strip()
    user = (
        db.query(models.User)
        .filter((models.User.email == ident.lower()) | (models.User.email == ident) | (models.User.username == ident))
        .first()
    )

    if not user:
        raise HTTPException(status_code=401, detail="Identifiant ou mot de passe invalide")

    if user.is_banned:
        raise HTTPException(status_code=403, detail="Votre compte a été suspendu par l'administration.")

    if not verify_password(creds.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Identifiant ou mot de passe invalide")

    try:
        send_welcome_message(db, user)
    except Exception as e:
        print(f"Error sending welcome message: {e}")

    token = create_access_token(data={"sub": user.id, "username": user.username})

    return {
        "token": token,
        "user": serialize_user_out(user, is_online=True),
    }
