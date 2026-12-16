# Database SQL Dump

`alexa_medika.sql` is a standalone PostgreSQL 18 dump containing the full schema (`offices`, `users`, `user_offices`, `sales`), the restricted `alexa_app` runtime role + grants, PostgreSQL Row-Level Security (RLS) policies on `sales`, and all seeded data (2 offices, 4 `argon2`-hashed test users, office assignments, and 24 sales records).

## Manual Import

```bash
createdb alexa_medika
psql -d alexa_medika -v ON_ERROR_STOP=1 -f database/alexa_medika.sql
```

## Seeded Test Accounts

Password for all 4 accounts: `Password123!`

| Email                        | Charts | Table | Component Library | User Management | Offices           |
| :--------------------------- | :----: | :---: | :---------------: | :-------------: | :---------------- |
| `superadmin@alexamedika.com` |  Yes   |  Yes  |        Yes        |       Yes       | Jakarta, Surabaya |
| `user2@alexamedika.com`      |  Yes   |  No   |        No         |       No        | Jakarta           |
| `user3@alexamedika.com`      |   No   |  Yes  |        No         |       No        | Surabaya          |
| `user4@alexamedika.com`      |  Yes   |  Yes  |        Yes        |       No        | Jakarta, Surabaya |
