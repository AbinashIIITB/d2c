# Connect Direct2Campus Leads to Google Sheets

## Set up Apps Script

1. Open the private spreadsheet that should receive leads. Choose the existing leads tab or create an empty tab named `Leads`. The script can use the existing column order and accepts the headers on row 1 or row 2, including `Name` or `Student Name` and `Phone`. For an empty tab it writes the headers on first sync.
2. Open **Extensions → Apps Script**. Replace the existing lead webhook code with the contents of [google-apps-script.js](../google-apps-script.js). This one script handles all four actions. Save the project.
3. In **Project Settings → Script Properties**, add these entries.

   - `SPREADSHEET_ID` is the value between `/d/` and `/edit` in the Google Sheets URL.
   - `LEADS_SHEET_NAME` is the exact tab name. It defaults to `Leads`.
   - `GOOGLE_SHEETS_WEBHOOK_SECRET` is a new random value shared only with the website server. Generate one with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.

4. Deploy the project as a **Web app** with **Execute as Me** and **Who has access → Anyone** so the website server can call it. The script checks the shared secret before reading or writing any data. If this project already has the D2C web app, use **Deploy → Manage deployments → Edit → New version** to update it. Copy the URL ending in `/exec`. Keep the spreadsheet itself private.

   [Google Apps Script web app deployment](https://developers.google.com/apps-script/guides/web)

## Configure the website

Set these server environment variables in your hosting project, or in `.env.local` for local development. Redeploy the website or restart the dev server after changing them.

```dotenv
GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
GOOGLE_SHEETS_WEBHOOK_SECRET=THE_SAME_SECRET_FROM_SCRIPT_PROPERTIES
ADMIN_JWT_SECRET=YOUR_RANDOM_ADMIN_SESSION_SECRET
ADMIN_PASSWORD=YOUR_ADMIN_PASSWORD
LEADS_PASSWORD=YOUR_LEADS_UNLOCK_PASSWORD
```

Set `EDITOR_PASSWORD` if the editor login is needed. Production requires `ADMIN_JWT_SECRET` and a password for each enabled account. For CMS publishing and a durable backup of website enquiries, configure Supabase and apply the migration in [CMS setup](CMS.md).

## Verify the connection

1. Open `/admin/leads`, unlock it, and click **Sync Now**. The page should report **Google Sheets connected** even if the tab is empty.
2. Submit a test enquiry using invented contact details. It should appear in the configured tab and in Leads with the same lead ID.
3. Change the test lead's status or notes in Leads and check the matching Sheet row. Edit the notes in the Sheet, then use **Sync Now** or wait for the dashboard's 15-second refresh. You can also add a new lead directly to the Sheet. The script assigns an ID on the next sync.
4. As an owner, delete the test lead from **Admin → Leads** to remove it from both the Sheet and any website backup. Deleting a row in the Sheet alone leaves any database copy visible in Leads.

Rows already in the Sheet keep their IDs. The script fills in missing IDs and adds missing lead columns. Keep the ID column intact when sorting or editing. New website submissions go to both configured destinations. If one destination is unavailable, a successful write to the other still saves the enquiry. Owners can open a database-only lead and click **Send to Google Sheets** to copy it after connection or after a Sheet outage. The legacy JSON store is available in development. Move records that exist only in that file into a private store before serving them in production.

The welcome popup controls are under **Admin → Website content → Contact page → Welcome popup**. Publish changes to the Contact form to update the fields and labels on both the Contact page and the popup.

## Give the team access

Apply [the team access migration](../supabase/migrations/20261130_team_access.sql) in Supabase. Sign in as an owner and open **Team access**. Create an invite and copy the one-time link to the intended person. The link expires after seven days. They use it to choose a password and then sign in with their email.

- **Owner** can publish content, manage the team, assign and delete leads, export CSV, and send missing leads to Google Sheets.
- **Content editor** can manage website content. Leads requires an owner or counselor account.
- **Leads counselor** can work with all leads or assigned leads only, depending on the invite settings. Counselors can update status and notes and share the lead details they can see.

Open a lead's details as an owner to assign a counselor, or select leads in the list to assign them together. Existing sessions end when an owner changes a team member's role or scope, deactivates them, or resets their password. The server checks the member's account and permissions on requests. The environment-based `admin` login remains available to the owner and uses the separate Leads password.
