import os
import asyncio
import logging
import sqlite3
from datetime import datetime, timezone

from aiohttp import web
from aiogram import Bot, Dispatcher
from aiogram.types import Update, Message, BusinessConnection
from aiogram.filters import CommandStart

logging.basicConfig(level=logging.INFO)
TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
DB = os.getenv("DATABASE_PATH", "archive.sqlite3")
PORT = int(os.getenv("PORT", "8080"))
BASE_URL = (os.getenv("WEBHOOK_BASE_URL") or os.getenv("RENDER_EXTERNAL_URL") or "").rstrip("/")
SECRET = os.getenv("WEBHOOK_SECRET", "")
PATH = "/telegram-webhook"

bot = Bot(TOKEN)
dp = Dispatcher()


def db():
    return sqlite3.connect(DB)


def init_db():
    with db() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS connections(
            connection_id TEXT PRIMARY KEY, owner_id INTEGER NOT NULL,
            is_enabled INTEGER NOT NULL DEFAULT 1)""")
        c.execute("""CREATE TABLE IF NOT EXISTS saved_messages(
            connection_id TEXT NOT NULL, chat_id INTEGER NOT NULL,
            message_id INTEGER NOT NULL, owner_id INTEGER NOT NULL,
            chat_title TEXT, sender TEXT, text TEXT, media_type TEXT,
            file_id TEXT, caption TEXT, saved_at TEXT,
            PRIMARY KEY(connection_id, chat_id, message_id))""")


def connection_owner(connection_id):
    with db() as c:
        row = c.execute(
            "SELECT owner_id FROM connections WHERE connection_id=? AND is_enabled=1",
            (connection_id,)
        ).fetchone()
    return row[0] if row else None


def store_message(m: Message):
    if not m.business_connection_id:
        return
    owner = connection_owner(m.business_connection_id)
    if not owner:
        return
    media_type, file_id = None, None
    if m.photo:
        media_type, file_id = "photo", m.photo[-1].file_id
    elif m.video:
        media_type, file_id = "video", m.video.file_id
    elif m.document:
        media_type, file_id = "document", m.document.file_id
    elif m.voice:
        media_type, file_id = "voice", m.voice.file_id
    elif m.audio:
        media_type, file_id = "audio", m.audio.file_id
    elif m.animation:
        media_type, file_id = "animation", m.animation.file_id
    sender = ""
    if m.from_user:
        sender = m.from_user.full_name or str(m.from_user.id)
    with db() as c:
        c.execute("""INSERT OR REPLACE INTO saved_messages
            (connection_id,chat_id,message_id,owner_id,chat_title,sender,text,
             media_type,file_id,caption,saved_at)
            VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
            (m.business_connection_id, m.chat.id, m.message_id, owner,
             m.chat.title or m.chat.full_name or str(m.chat.id), sender,
             m.text, media_type, file_id, m.caption,
             datetime.now(timezone.utc).isoformat()))


def get_saved(connection_id, chat_id, message_id):
    with db() as c:
        return c.execute("""SELECT owner_id,chat_title,sender,text,media_type,
            file_id,caption FROM saved_messages
            WHERE connection_id=? AND chat_id=? AND message_id=?""",
            (connection_id, chat_id, message_id)).fetchone()


async def send_saved(owner, row, heading):
    _, chat, sender, text, media_type, file_id, caption = row
    body = f"{heading}\nЧат: {chat}\nОт: {sender or 'неизвестно'}"
    content = text or caption or ""
    if content:
        body += f"\n\n{content}"
    if media_type == "photo" and file_id:
        await bot.send_photo(owner, file_id, caption=body[:1024])
    elif media_type == "video" and file_id:
        await bot.send_video(owner, file_id, caption=body[:1024])
    elif media_type == "document" and file_id:
        await bot.send_document(owner, file_id, caption=body[:1024])
    elif media_type == "voice" and file_id:
        await bot.send_voice(owner, file_id, caption=body[:1024])
    elif media_type == "audio" and file_id:
        await bot.send_audio(owner, file_id, caption=body[:1024])
    elif media_type == "animation" and file_id:
        await bot.send_animation(owner, file_id, caption=body[:1024])
    else:
        await bot.send_message(owner, body[:4096])


@dp.message(CommandStart())
async def start(m: Message):
    await m.answer(
        "Привет! Я сохраняю новые сообщения из подключённых личных чатов, "
        "чтобы показать их, если собеседник удалит или отредактирует сообщение.\n\n"
        "Для работы подключи меня в Telegram: Настройки → Telegram для бизнеса "
        "→ Чат-боты → выбери этого бота и разреши доступ к чтению сообщений.\n\n"
        "Я сохраняю только сообщения, поступившие после подключения. "
        "Отключить меня можно в тех же настройках."
    )


@dp.business_connection()
async def business_connection(b: BusinessConnection):
    with db() as c:
        c.execute("""INSERT OR REPLACE INTO connections
            (connection_id,owner_id,is_enabled) VALUES(?,?,?)""",
            (b.id, b.user.id, int(b.is_enabled)))
    if b.is_enabled:
        await bot.send_message(
            b.user.id,
            "Подключение получено. Теперь я буду сохранять новые сообщения "
            "в чатах, к которым ты разрешил доступ."
        )


@dp.business_message()
async def business_message(m: Message):
    store_message(m)


@dp.edited_business_message()
async def edited_business_message(m: Message):
    if not m.business_connection_id:
        return
    owner = connection_owner(m.business_connection_id)
    old = get_saved(m.business_connection_id, m.chat.id, m.message_id)
    if owner and old:
        await send_saved(owner, old, "✏️ Собеседник изменил сообщение. Вот прежняя версия:")
    store_message(m)


@dp.deleted_business_messages()
async def deleted_business_messages(event):
    owner = connection_owner(event.business_connection_id)
    if not owner:
        return
    for message_id in event.message_ids:
        row = get_saved(event.business_connection_id, event.chat.id, message_id)
        if row:
            try:
                await send_saved(owner, row, "🗑 Сообщение удалено. Сохранённая копия:")
            except Exception:
                logging.exception("Could not send archived message")


async def health(_):
    return web.Response(text="Message archive bot is running")


async def webhook(request):
    if SECRET and request.headers.get("X-Telegram-Bot-Api-Secret-Token") != SECRET:
        raise web.HTTPUnauthorized()
    data = await request.json()
    update = Update.model_validate(data)
    asyncio.create_task(dp.feed_update(bot, update))
    return web.Response(text="OK")


async def startup(app):
    init_db()
    if not BASE_URL:
        raise RuntimeError("WEBHOOK_BASE_URL or RENDER_EXTERNAL_URL is required")
    await bot.set_webhook(
        BASE_URL + PATH,
        secret_token=SECRET or None,
        allowed_updates=[
            "message", "business_connection", "business_message",
            "edited_business_message", "deleted_business_messages"
        ],
        drop_pending_updates=True
    )
    logging.info("Webhook registered: %s", BASE_URL + PATH)


async def cleanup(app):
    await bot.delete_webhook()
    await bot.session.close()


def create_app():
    app = web.Application()
    app.router.add_get("/", health)
    app.router.add_post(PATH, webhook)
    app.on_startup.append(startup)
    app.on_cleanup.append(cleanup)
    return app


if __name__ == "__main__":
    web.run_app(create_app(), host="0.0.0.0", port=PORT)
