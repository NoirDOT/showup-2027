# Show Up 2027

A small accountability app for one group of people who want to get fit in 2027.

The group chat stays in WhatsApp. This app keeps the numbers:

- One daily check-in for calories, steps and exercise minutes
- One exercise streak and one daily check-in streak
- Weekly goals for calories, steps and exercise
- One weekly weigh-in
- One group board with today's check-ins, step goals, exercise and streaks
- A WhatsApp share button with a ready weekly update

There is no chat, no squads and no public feed. Raw calories and body weight are not shown to the group. Only you see your weight number.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The first start creates `data/showup.db` and adds demo people and demo data.

- Demo login: **Maya**, PIN **1234**
- Invite code for new members: **SHOWUP2027**

## Real launch

Set these before the first real start:

| Variable | Purpose |
| --- | --- |
| `INVITE_CODE` | The code new members need to create an account. Change it. |
| `SEED_DEMO=false` | Do not add the demo people or demo data. |
| `DATABASE_PATH` | Optional path for the SQLite file. Default: `data/showup.db`. |

For a real launch, start with no existing `data/showup.db`, or remove the demo rows before you invite people. Do not set `SEED_DEMO=false` and keep an old demo database.

```bash
cp .env.example .env.local
# Edit .env.local, then:
npm run build
npm start
```

Use one server with a persistent disk for `data/showup.db`, and serve it over HTTPS. Back up the database file. For 33 people this needs very little memory or storage.

## Notes

- Calories are one daily total. There is no food database.
- The exercise streak counts consecutive days with at least 1 exercise minute. A rest day resets it.
- A daily check-in can have blank fields. Saving the day still keeps the check-in streak.
- Weekly goals copy forward to the next week. A new week starts on Monday in the date sent by the browser.
- The sign-in PIN is 4 to 8 digits. Five wrong tries lock that name for 5 minutes.
