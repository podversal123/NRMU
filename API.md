# NRMU mobile app API

Base URL (after deploy): `https://nrmu-fawn.vercel.app/api/v1/`
Local testing: `http://<your-computer-ip>:3000/api/v1/` (Android emulator: `http://10.0.2.2:3000/api/v1/`)

- Requests and responses are JSON.
- Add `?lang=hi` (or any site language code) to get text in that language. Default is English.
- Login required (marked 🔒): send header `Authorization: Bearer <token>`. The token lasts 14 days. To sign out, delete it in the app.
- Errors: `{"error": "code", "message": "text to show"}` with status 400, 401, 403, 404 or 429.
- A picture or file address that starts with `/` needs the site address in front of it.
- Times are ISO 8601.

## Login and profile

| Method and path | Body | Returns |
|---|---|---|
| POST `auth/login` | `{"mobile","password"}` | `{"token","name","mustChangePassword"}` |
| POST `auth/register` | `name, mobile, email, division, branch, department, designation, password, password2, consent: true` | `{"ok":true}`; an admin must approve before login |
| GET `me` 🔒 | | profile |
| PUT `me` 🔒 | any of `name, email, designation, department, removePhoto: true`; or multipart with a `photo` file (square JPEG, at most 400 KB) | new profile |
| PUT `me/password` 🔒 | `{"current","next","again"}` (at least 8 characters) | `{"ok":true}` |

`division`, `branch`, `department` are the ids from `GET lookups`. Mobile, division and branch can only be changed by the office (admin panel).

## Meetings

For members (found by the member's mobile number in the invitation list):

| Method and path | Body | Returns |
|---|---|---|
| GET `meetings` 🔒 | | list, latest first |
| GET `meetings/{id}` 🔒 | | one meeting |
| POST `meetings/{id}/rsvp` 🔒 | `{"answer":"yes"}` (`yes`, `maybe`, `no`) | `{"ok":true}` |
| POST `meetings/{id}/join` 🔒 | | join details |

For invited people who are not members:

| Method and path | Body | Returns |
|---|---|---|
| POST `meet/{shareToken}/enter` | `{"mobile"}` | `{"personToken"}` |
| GET `meet/{personToken}` | | one meeting |
| POST `meet/{personToken}/rsvp` | `{"answer"}` | `{"ok":true}` |
| POST `meet/{personToken}/join` | | join details |

Meeting fields: `id, title, startsAt, endsAt, mode (online | in_person | hybrid), state (upcoming | live | ended | completed | cancelled), venue, agenda[], invitedName, rsvp, canAnswer, online, joinOpensAt, canJoin`.

Join opens 15 minutes before the start. The answer is one of:

- `{"type":"google_meet","url"}`: open the url.
- `{"type":"agora","appId","channel","token","uid","names","presenceToken"}`: join with the Agora SDK, then send `POST https://nrmu-fawn.vercel.app/api/meet/presence` (not under v1) with `{"token": presenceToken, "event": "joined"}` and later `"left"`.

## Grievance

| Method and path | Body | Returns |
|---|---|---|
| POST `grievances` | `name, mobile, email, division, branch, type, subject, details` (details at least 20 characters) | `{"ticket"}` |
| POST `grievances/track` | `{"ticket","mobile"}` | status and timeline |
| POST `grievances/help` | `{"text"}` | related answers, orders and your own grievances |

## Polls

| Method and path | Body | Returns |
|---|---|---|
| GET `polls` | | list |
| GET `polls/{id}` | | poll with options, `voted`, `canVote` (send the token to get these right) |
| POST `polls/{id}/vote` 🔒 | `{"options":[3]}` | `{"ok":true}` |

## Feed

| Method and path | Body | Returns |
|---|---|---|
| GET `feed?from=all|union|members&topic=&cursor=` | | `{"items","next","state"}`; pass `next` back as `cursor` |
| GET `feed/topics` | | topics |
| GET `feed/mine` 🔒 | | my posts and their status |
| GET `feed/posts/{id}` | | one member post |
| POST `feed/posts` 🔒 | `{"body","topic","anonymous":false}` (text only; goes to admin for approval) | `{"ok":true}` |
| POST `feed/{order|member}/{id}/like` 🔒 | `{"like":true}` | `{"likes","liked"}` |
| GET `feed/{order|member}/{id}/comments` | | comments |
| POST `feed/{order|member}/{id}/comments` 🔒 | `{"body","kind":"comment"}` (or `suggestion`) | `{"total","comment"}` |
| DELETE `feed/comments/{id}` 🔒 | | `{"total"}` |
| POST `feed/{order|member}/{id}/report` 🔒, `feed/comments/{id}/report` 🔒 | `{"reason"}` | `{"ok":true}` |

## Public content (GET)

`home`, `orders?q=&cat=&year=&page=`, `orders/{id}`, `categories`, `events`, `gallery`, `gallery/{id}`, `officials`, `divisions`, `divisions/{slug}`, `committee/women`, `committee/youth`, `public-meetings`, `public-meetings-by-type/{typeId}`, `public-meetings/{id}`, `reels`, `pages/{slug}`, `lookups`, `ui`

## Not in the API yet

Photos or videos in a feed post, e-magazine subscription payment, push notifications.
