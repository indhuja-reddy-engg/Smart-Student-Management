# Server environment

The API reads these variables from `server/.env`. The file is never committed.
Add the optional ones only when you have the keys.

| Variable | Required | Purpose |
| --- | --- | --- |
| `NODE_ENV` | no | `development` or `production` (default `development`) |
| `PORT` | no | API port (default `5000`) |
| `HOST` | no | Bind address (default `127.0.0.1`) |
| `MONGO_URI` | yes | MongoDB connection string |
| `CLIENT_URL` | no | Allowed browser origin for CORS (default `http://localhost:5173`) |
| `JWT_SECRET` | production only | Signing key for session tokens. Use a long random string. |
| `JWT_EXPIRES_IN` | no | Session lifetime (default `7d`) |
| `GEMINI_API_KEY` | no | Enables the Gemini answer in the AI assistant |
| `GEMINI_MODEL` | no | Default `gemini-2.0-flash` |
| `GOOGLE_CLIENT_ID` | no | Google Calendar OAuth client |
| `GOOGLE_CLIENT_SECRET` | no | Google Calendar OAuth secret |
| `GOOGLE_REDIRECT_URI` | no | Must match the Google client exactly (default `http://127.0.0.1:5000/api/calendar/callback`) |
| `SERVER_URL` | no | Public URL of this API |

## Demo accounts after `npm run seed`

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@college.edu` | `Admin@123` |
| Faculty | `meera.iyer@college.edu` | `Faculty@123` |
| Student | `student@college.edu` | `Student@123` |

## Google Calendar setup

1. In Google Cloud, create an OAuth 2.0 **Web application** client.
2. Add the redirect URI `http://127.0.0.1:5000/api/calendar/callback`.
3. Enable the **Google Calendar API**.
4. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `server/.env`.
5. Restart the API. The planner page then shows **Connect Google Calendar**.

Without these values the app shows "not configured" and never pretends to sync.

## Gemini setup

Set `GEMINI_API_KEY` in `server/.env` and restart the API. Without a key the AI
assistant still answers, using the rule-based fallback built from the student's
own records.
