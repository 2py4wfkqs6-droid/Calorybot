# Message Archive Bot

Minimal Telegram Business message archive prototype.

## Required environment variables
- TELEGRAM_BOT_TOKEN: token from @BotFather
- WEBHOOK_BASE_URL: public Render URL, e.g. https://your-service.onrender.com
- WEBHOOK_SECRET: random secret (Render can generate it)
- DATABASE_PATH: optional SQLite path

## Setup
1. Create a bot with @BotFather.
2. Deploy this repository as a Render web service using render.yaml.
3. Set the environment variables above.
4. In Telegram Business settings, connect the bot and grant message-reading permission for the chats you want it to process.
5. Send a new message to the business account, then edit or delete it to test.

Only messages received after the connection is enabled can be archived. This prototype does not include Stars billing yet. It stores text and common media file identifiers in SQLite; Render's free filesystem is ephemeral, so this is for testing only, not production.
