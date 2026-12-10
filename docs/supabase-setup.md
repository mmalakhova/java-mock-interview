# JavaBloom — Supabase

## Подключение production

В Supabase Settings → Integrations: репозиторий mmalakhova/java-mock-interview, Working directory = ".", Deploy to production = on, Production branch = main. Миграция в supabase/migrations создаёт только новую таблицу и политики. До merge проверь, что таблица с таким именем ещё не существует; автоматическая миграция не требует Pro. Не выполняй тот же SQL вручную перед автоматической миграцией.

В Supabase Authentication → URL Configuration:
- Site URL: https://javabloom.ru/
- Redirect URLs: https://javabloom.ru/ (и http://localhost:5173/ для локальной разработки).
- Email provider enabled, confirm email enabled. Письма регистрации и восстановления PKCE нужно открывать в том же браузере, где запросили их. Для публичной регистрации настрой SMTP: встроенная отправка ограничена адресами участников организации и лимитами Supabase.

В Supabase Connect / Settings → API Keys скопируй Project URL и publishable key (sb_publishable_...). В GitHub Settings → Secrets and variables → Actions → Variables создай repository variables:
- VITE_SUPABASE_URL
- VITE_SUPABASE_PUBLISHABLE_KEY

Это публичные значения, а не пароли. Никогда не помещай sb_secret_, service_role, DB password или management access token во frontend или эти переменные.

После merge проверь результат production migration в Supabase; в Table Editor должна быть personal_questions с включённым RLS. Запусти Deploy JavaBloom из main. Для локального запуска скопируй frontend/.env.example в frontend/.env.local и подставь значения.

## Проверка после подключения

1. Создать аккаунт, подтвердить email, войти. Проверить выход и восстановление пароля.
2. Добавить вопрос в Kafka, без ответа; затем добавить ответ, изменить раздел, проверить поиск, повторение и мок, удалить вопрос.
3. Открыть сайт в другом браузере под тем же аккаунтом, проверить облачные вопросы.
4. Создать второй тестовый аккаунт (с собственным адресом), проверить отсутствие вопросов первого; при прямом запросе к Data API с JWT второго аккаунта чтение чужой записи возвращает пустой результат, изменение/удаление не затрагивает запись, вставка с чужим user_id запрещена. Без JWT доступ запрещён. Не использовать административный ключ для этого теста.
5. Гостевой режим сохраняет прежний localStorage. Для переноса прогресса: выйти, экспортировать JSON, войти и импортировать. Прогресс, журналы и заметки в первой версии не синхронизируются; они хранятся в отдельном локальном пространстве по ID аккаунта. Облачные вопросы не включены в локальный JSON. Тесты с вариантами ответа и флеш-карточки используют прежние банки, личные вопросы участвуют в теории, поиске, очереди повторения и моках.

CI также проверяет четыре RLS-политики на отдельном PostgreSQL 16 с тестовым auth.uid(). Это не заменяет проверку настоящего Supabase Auth и Data API. SQL-файлы из supabase/tests не запускаются на production.
