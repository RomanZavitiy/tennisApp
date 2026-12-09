# Чекліст запуску — MatchFinder Kraków

Покроковий список для людини: усе, що код не може зробити сам (сторонні акаунти, DNS, секрети,
ручні команди). Відмічай пункти по ходу; кожен має «Як перевірити». Контекст і рішення —
`.agents/decisions.md`; що ще відкрите загалом — `docs/ROADMAP.md`.

## Стан на 2026-12-09

**Зроблено:**

- Домен `spinbuddy.pl` живий (home.pl → Vercel, HTTPS, `www` → 308 на основний).
- Supabase Auth: Site URL і Redirect URLs на `spinbuddy.pl`; Custom SMTP через Resend; шаблони
  листів з `docs/email-templates/` вставлені (лист з кнопкою **і** кодом, посилання працює в
  будь-якому браузері).
- Resend: домен Verified, листи йдуть від `no-reply@spinbuddy.pl` (#139).
- Vercel env: `RESEND_API_KEY`, усі чотири `VAPID_*` (`VAPID_SUBJECT` =
  `mailto:spinbuddy.app@gmail.com`).
- Regulamin і Privacy Policy, EN + PL, з даними оператора (#140). Версія згоди `2026-12-08`.
- Вхід кодом із листа перевірено на production двома акаунтами.

**Лишилось (за пріоритетом):**

1. 🔴 Решта смоук-тесту на `spinbuddy.pl`: push (заявка з другого акаунта), оферта → заявка →
   прийняття → чат → результат → підтвердження → ELO (розділ 6, п. 3).
2. 🔴 `pg_dump` перед анонсом; файл тримати ≤ 30 днів (обіцяно в Privacy Policy).
3. 🔴 Supabase → Authentication → Rate Limits: «sending emails» підняти до 50–100/год.
4. 🟡 Окремий prod-проєкт Supabase (розділ 4) — поки preview і production ділять одну базу.
5. 🟡 Sentry і PostHog (розділи 2–3), терміни зберігання 90 днів / 12 міс.
6. 🟡 Щогодинні нагадування (`.github/workflows/notification-reminders.yml`) ще б'ють у
   `spinbuddy.vercel.app` → перевести на `spinbuddy.pl` або cron-job.org; **лише після цього**
   ставити редирект `spinbuddy.vercel.app` → `spinbuddy.pl` (інакше curl отримає 308 і
   нагадування мовчки зупиняться).
7. 🟢 2FA на Vercel, Supabase, GitHub, Resend.
8. 🟢 ImprovMX: `kontakt@spinbuddy.pl` → `spinbuddy.app@gmail.com` (MX + SPF на корені домену;
   не конфліктує з Resend на `send`/`rsend`).
9. 🟢 Юрист читає Regulamin/Privacy.
10. 🟢 Жовтень 2027: перенести домен з home.pl (продовження 221 zł/рік).

**Витрати зараз:** 0 zł/міс, крім домену. Перші платні кроки, коли впремося в ліміти:
Supabase Pro ~25 $/міс (БД > 500 MB, бекапи), Vercel Pro 20 $/міс (з першим доходом — Hobby лише
некомерційний), Resend 20 $/міс (> 100 листів/день). Окремий prod-проєкт на Free безкоштовний;
на Pro кожен проєкт в одній організації платний — staging тоді тримати в окремій Free-організації.

## 1. Домен і листи (5.13 → 1.19)

1. ✅ Домен `spinbuddy.pl` (home.pl, до 7.12.2027; продовження 221 zł — до листопада 2027
   перенести до дешевшого реєстратора з kodem AuthInfo). DNS у home.pl: A `@` і CNAME `www` на
   Vercel (`www` → 308 на `spinbuddy.pl`).
2. ✅ Домен у Resend (регіон EU), DNS-записи DKIM/SPF/DMARC додані в home.pl.
3. ✅ Resend «Verified»; ключ «Sending access» → Vercel `RESEND_API_KEY` (Preview і Production).
4. ✅ `FROM_ADDRESS` у `lib/email/send.ts` = `SpinBuddy <no-reply@spinbuddy.pl>`.
5. ✅ (окремий ключ Resend `supabase-smtp`; host `smtp.resend.com`, порт 465, user `resend`,
   sender `no-reply@spinbuddy.pl`). Supabase Dashboard → Authentication → Settings → SMTP Settings: увімкнути "Custom SMTP",
   заповнити хостом/портом/ключем Resend (Resend → SMTP, окремий API-ключ з правами send-only).
   Це замінює листи Supabase (magic link тощо) на відправку через Resend з верифікованого
   домену — зараз вони йдуть зі стандартної Supabase-адреси.

6. Vercel (Preview **і** Production) → `UNSUBSCRIBE_SECRET` = довгий випадковий рядок
   (`openssl rand -base64 32`). Без нього лист-фолбек (заявка/прийняття гравцю без push) не
   будується — дія вже не падає (`lib/notifications/notify.ts`), але лист не йде.

**Як перевірити:** надісланий лист (magic link на `/login`) приходить з адреси на твоєму
домені, не з `resend.dev` чи `supabase.io`.

## 2. PostHog (6.5, 6.6)

1. posthog.com → New project, регіон **EU** (не US — рішення 2026-10-14).
2. Project Settings → API Keys → Project API Key.
3. Vercel (Preview **і** Production) → `POSTHOG_KEY` = цей ключ. `POSTHOG_HOST` можна не
   додавати — код сам використовує EU-хост за замовчуванням (`.env.example`).
4. Локально: та сама змінна в `.env.local`, якщо хочеш бачити події під час розробки.

**Як перевірити:** зроби будь-яку подію (напр. створи оферту) → PostHog → Activity — подія
`offer_created` з'являється протягом секунд, без email/імені у властивостях.

## 3. Sentry (6.19)

1. sentry.com → New project → платформа **Next.js**, безкоштовний план (рішення 2026-10-14).
2. Project Settings → Client Keys (DSN) → скопіювати DSN.
3. Vercel (Preview і Production):
   - `SENTRY_DSN` і `NEXT_PUBLIC_SENTRY_DSN` = той самий DSN.
   - `SENTRY_ORG`, `SENTRY_PROJECT` = слаги з URL дашборду Sentry.
   - `SENTRY_AUTH_TOKEN` — Settings → Auth Tokens → створити з правом `project:releases`; лише
     для білду (сорс-мепи), не читається рантаймом.
4. Локально (`.env.local`): той самий `SENTRY_DSN`/`NEXT_PUBLIC_SENTRY_DSN`, якщо хочеш бачити
   помилки під час розробки — необов'язково.

**Як перевірити (навмисна тестова помилка на preview):**
1. Відкрити будь-яку сторінку preview-деплою з доданим DSN.
2. У браузерній консолі на цій сторінці виконати `throw new Error("sentry test")`
   (або тимчасово додати кнопку/код, що кидає помилку, і натиснути) — перевіряє клієнтський
   `instrumentation-client.ts`.
3. Для серверної частини: будь-яка вже наявна помилка в server action чи сторінці (напр.
   тимчасово зіпсований запит) спрацює через `instrumentation.ts`/`sentry.server.config.ts`.
4. Sentry → Issues — обидві помилки з'являються протягом хвилини, без email/cookie
   у вкладці Request (перевіряє `lib/monitoring/scrub-event.ts`).
5. Прибрати тестовий код перед тим, як лишити preview для реальних людей.

## 4. Другий проєкт Supabase: staging і production (6.9, 6.10)

1. supabase.com → New project (регіон `eu-west-1`, як і зараз) — це стане **production**.
   Існуючий проєкт стає **staging** (Preview).
2. `pnpm prisma migrate deploy` проти нового prod-проєкту (`DATABASE_URL`/`DIRECT_URL`
   тимчасово в терміналі, не в `.env.local`) — створює всі таблиці з нуля. Детальний процес і
   чому він ручний — `.agents/decisions.md`, запис 2026-10-16 «Застосування міграцій до prod».
3. Supabase Storage (prod): створити бакет `avatars` з тими самими policies, що в staging
   (Dashboard → Storage → Policies, скопіювати вручну або `supabase db dump` і застосувати).
4. Vercel: перенести окремі значення `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` для Production на новий prod-проєкт; Preview лишає
   поточні (staging) значення. Повна таблиця — `README.md`, розділ «Середовища».
5. Призначити собі роль адміна в **prod**-БД (SQL, той самий запит, що й у staging — деталі в
   PR слайсу I, `decisions.md` 2026-10-15).
6. У prod-проєкті Auth повторити все, що вже налаштовано в поточному: шаблони **Magic Link** і
   **Confirm signup** з `docs/email-templates/` (інакше лист без коду, а посилання працює лише
   в тому ж браузері), Custom SMTP через Resend, Site URL/Redirect URLs `https://spinbuddy.pl`,
   Rate Limits для листів, вхід через Google.

**Як перевірити:** `pnpm prisma migrate status` проти prod-БД → «Database schema is up to
date!». Відкрити Production-деплой, зареєструватись тестовим акаунтом — профіль і дані не
перетинаються з тим, що бачить staging/preview.

## 5. Тексти Regulamin і Privacy Policy (6.11, 6.12)

1. ✅ Текст написано (EN і PL, `messages/*.json`, ключі `TermsPage.sections` /
   `PrivacyPage.sections`; Draft-банер прибрано; `CURRENT_CONSENT_VERSION` = `2026-12-08`).
   Писався з нуля під функції SpinBuddy — **не перевірений юристом**; бажано показати юристу
   до анонсу, особливо розділи про відповідальність і передачу даних поза ЄЕЗ.
2. ✅ Оператор і адреса для кореспонденції — `lib/legal/operator.ts` (RODO art. 13 вимагає їх
   на сторінці). Адреса поки без номера квартири — дописати, якщо листи не доходять.
3. Якщо пізніше міняється сам текст — знову підняти `CURRENT_CONSENT_VERSION`. Зміна лише
   контактів в `operator.ts` нової згоди не потребує.
4. Тексти обіцяють: бекапи ≤ 30 днів, статистика PostHog ≤ 12 міс., помилки Sentry ≤ 90 днів.
   Виставити ці терміни в налаштуваннях PostHog/Sentry і не тримати `pg_dump` довше 30 днів.

**Як перевірити:** `/terms` і `/privacy` без банера «Draft»; наявний тестовий акаунт при
наступному вході бачить `/consent` (бо версія змінилась).

## 6. День запуску

1. **Бекап:** на Free-плані Supabase бекапів, які можна відновити з дашборду, немає (вони з
   Pro) — зробити ручний `pg_dump` (з `DIRECT_URL`, порт 5432, `pg_dump` версії 17) перед
   запуском і далі щотижня; зберігати зашифровано, не в git, видаляти через 30 днів.
2. **Перший `migrate deploy`:** якщо з кроку 4 минув час і накопичились нові міграції —
   `pnpm prisma migrate status` проти prod, потім `pnpm prisma migrate deploy`, перш ніж
   анонсувати запуск.
3. **Смоук-тест 4 флоу на prod** (ті самі, що покриває e2e, AGENTS.md §7 — тут вручну, у
   браузері, на справжньому production-URL):
   - Вхід → онбординг (включно з новим чекбоксом згоди).
   - Створити оферту → побачити її у стрічці.
   - Заявка на оферту → прийняття → повідомлення в чаті.
   - Результат матчу → підтвердження суперником → зміна ELO в обох профілях.
4. Перевірити Sentry і PostHog дашборди — події зі смоук-тесту там з'явились.
5. Анонсувати.

## Підсумок — чого не вистачало на старті цієї сесії

Перевірено `.env.local` на початку (2026-10-16): жодного з наведених нижче секретів/сервісів
не було, тому код у цій сесії додано в режимі «мовчки нічого не шле без ключа» (той самий
патерн, що вже в `lib/push/send-push.ts`), а не з живою інтеграцією:

- Домен і верифікація Resend (розділ 1).
- `POSTHOG_KEY` (розділ 2).
- `SENTRY_DSN`/`SENTRY_ORG`/`SENTRY_PROJECT`/`SENTRY_AUTH_TOKEN` (розділ 3).
- Другий проєкт Supabase (розділ 4).
- Тексти Regulamin/Privacy (розділ 5) — сторінки є, текст — ні.

Усе інше зі слайсу J (аналітика, Sentry-код, експорт даних, легал-сторінки й згода, мапінг
env у README) — зроблено в коді цієї сесії і не потребує додаткових дій, крім пунктів вище.
