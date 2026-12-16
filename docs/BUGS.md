# The six deliberate bugs

Darwaza is a demo target, so it carries six bugs on purpose. Each one copies a kind of flaw that real users have reported in public; the sources are listed under each bug. They are kept exactly as written here, and tests pin them so they don't get fixed by accident.

| # | Where | What the user sees | Kind |
|---|---|---|---|
| 1 | `apps/darwaza-api/src/auth/signin.ts` (key on line 10, throw on line 14) | Sign-up worked, but sign-in says "No account with this email" | Error (404) |
| 2 | `apps/darwaza-api/src/dues/pay.ts` (`Math.round(parseFloat(amount) * 100)`) | A ₹1,00,000 corpus payment is recorded as ₹1 | Silent (201) |
| 3 | `apps/darwaza-api/src/guests/preapprove.ts` (`new Date().toISOString().slice(0, 10)`) | A pass for "tomorrow" made just after midnight is dated today | Silent (201) |
| 4 | `apps/darwaza-api/src/me.ts` (`r.vehicles.map(...)`) | Home crashes for residents imported from the old sheet | Crash (500) |
| 5 | `apps/darwaza-api/src/guests/pass.ts` (`btoa(JSON.stringify(...))`) | The guest pass crashes for a Hindi name but works for "José Mañas" | Crash (500) |
| 6 | `apps/darwaza-api/src/auth/signup.ts` (`isDisposableDomain(domain)`) | A legitimate domain is rejected as "disposable" | Error (400) |

## 1. Capital letters in the email: "No account with this email"

Sign-up stores the account under `email.trim().toLowerCase()`. Sign-in looks it up with the email exactly as typed, so anyone who typed a capital letter (`Kiran.Rao@Example.com`), or whose phone capitalised the first letter, gets "No account with this email". The `demo/fixed` branch changes the lookup key to `email.trim().toLowerCase()`; the throw stays on line 14.

Public reports:
- https://github.com/supabase/auth-js/issues/435
- https://github.com/danilop/LambdAuth/issues/31
- https://github.com/reactive-resume/reactive-resume/issues/1740
- https://github.com/medusajs/medusa/issues/9886
- https://github.com/strapi/strapi/issues/3221

## 2. Indian digit grouping: ₹1,00,000 saved as ₹1

The web app formats the amount as you type (`1,00,000`). The API runs `parseFloat`, which stops at the first comma, so it stores 100 paise. The answer is a 201 with no error.

Public reports:
- https://github.com/actualbudget/actual/issues/6794
- https://issues.civicrm.org/jira/browse/CRM-17647
- https://stackoverflow.com/questions/11665884/how-can-i-parse-a-string-with-a-comma-thousand-separator-to-a-number

## 3. "Tomorrow" in UTC: a pass dated a day early

`new Date().toISOString().slice(0, 10)` is the UTC date. Between 00:00 and 05:29 IST it is still yesterday in UTC, so a pass for "tomorrow" made at 00:40 IST on Dec 18 is valid on Dec 18, which is today for the resident. Outside that window the two dates agree, so the bug shows only while the API's clock reads 18:30–23:59 UTC. The test `PG2` pins it with a mocked clock.

Public reports:
- https://github.com/Hacker0x01/react-datepicker/issues/1018
- https://stackoverflow.com/questions/10830357/javascript-toisostring-ignores-timezone-offset
- https://stackoverflow.com/questions/55384102/aws-lambda-timezone

## 4. Rows from before a schema change: Home crashes

Residents imported from the society's 2024 sheet have no `vehicles` attribute, because it was added later. `getMe` calls `r.vehicles.map(...)` with no fallback and throws a `TypeError`. The seeded resident `u_00000000000000a4` has this shape.

Public reports:
- https://github.com/RocketChat/Rocket.Chat/issues/26365
- https://github.com/wekan/wekan/issues/1703

## 5. `btoa` and non-Latin-1 names: the guest pass crashes

The gate token is `btoa(JSON.stringify({ g, f, d }))`. `btoa` accepts only characters up to U+00FF, so "José Mañas" works and "सुनीता देवी" throws `InvalidCharacterError`.

Public reports:
- https://github.com/stenciljs/core/issues/6643
- https://github.com/medplum/medplum/issues/5160
- https://github.com/backstage/backstage/issues/4276

## 6. A stale disposable-domain list: a real domain is blocked

Sign-up rejects any domain on the `disposable-email-domains` list (pinned at 1.0.62, 121,570 domains). Lists like this collect false positives over time, so a legitimate company domain can be refused. Unlike the others, this bug depends on the real value, not on its shape. In the demo, `someone@mailinator.com` stands in for that real domain.

Public reports:
- https://github.com/ivolo/disposable-email-domains/issues/980
- https://github.com/ivolo/disposable-email-domains/issues/993

## Try them locally

Start the app with `npm run local` and `npm run dev`, then open http://localhost:5180.

1. **Sign-in:** sign up as `Kiran.Rao@Example.com`, sign out, and sign in with the same email. You get "No account with this email". Typing it in lowercase works.
2. **Dues:** go to Pay dues, choose Corpus fund, and type `100000`. The field shows `1,00,000`, and paying shows "Payment saved: ₹1".
3. **Tomorrow's pass:** pre-approve a guest for Tomorrow while the API's clock is between 18:30 and 23:59 UTC. The pass is valid on today's date in India. At any other time, run `npm test -w @darwaza/api` and look at `PG2`.
4. **Imported resident:** in the browser console, run `sessionStorage.setItem("darwaza.userId", "u_00000000000000a4"); location.hash = "#/home"; location.reload()`. Home shows "Something went wrong.". Without the browser: `curl -i http://127.0.0.1:8780/api/app/me -H "x-darwaza-user: u_00000000000000a4"` returns a 500.
5. **Guest pass:** pre-approve a guest named `सुनीता देवी` and press Show QR. You get "Something went wrong.". A guest named `José Mañas` gets a token.
6. **Disposable domain:** sign up with `someone@mailinator.com`. You get "Disposable email addresses are not allowed".
