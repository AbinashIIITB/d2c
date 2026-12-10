# Connect Direct2Campus Leads to Telegram

Receive instant push notifications on your phone whenever a student submits any enquiry form on the website.

## 1. Create the Telegram Bot

1. Open Telegram on your phone (or desktop) and search for **`@BotFather`** (verified blue check).
2. Send `/newbot`.
3. Enter a display name (for example: `Direct2Campus Leads`).
4. Enter a username ending in `bot` (for example: `direct2campus_leads_bot`).
5. Copy the **Bot Token** that BotFather replies with (looks like `123456789:AAH...`).
6. **Important:** Tap the `t.me/<your_bot_username>` link in BotFather's message and press **Start** inside the chat. Telegram bots cannot initiate a DM with you until you press Start.

## 2. Get Your Chat ID

- **For your personal phone DM:**
  1. Search for **`@userinfobot`** (or `@raw_data_bot`) in Telegram and tap **Start**.
  2. Copy your numeric **`Id`** (for example `987654321`).

- **Optional — for a team Telegram group instead (or multiple phones):**
  - Add your bot to the group, send one message in the group, then open `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates` in a browser and copy the negative `"chat":{"id":-100...}` value.
  - To notify multiple people/groups at once, separate multiple IDs with commas (e.g. `987654321,-1001234567890`), and make sure each DM recipient has tapped **Start** on the bot.

## 3. Add Environment Variables on Vercel

In **Vercel → Project Settings → Environment Variables** (Environment: **Production**), add:

```dotenv
TELEGRAM_BOT_TOKEN=123456789:AAH_YOUR_BOT_TOKEN_HERE
TELEGRAM_CHAT_ID=987654321
```

Optional: set `NEXT_PUBLIC_SITE_URL=https://direct2campus.com` if you use a custom domain other than `direct2campus.com` (used for the `Open Admin Leads →` link inside the Telegram alert).

After saving, click **Deployments → ⋯ → Redeploy** on Vercel.

## 4. Test the Integration

1. Sign in to `/admin/leads`, unlock Leads, and click **Telegram Alerts → Send Test Alert**.
2. Confirm the test message arrives on your phone.
3. Submit a test enquiry on the website — you should receive an instant Telegram notification with the student's name, tap-to-call phone number, course/college details, and category.
