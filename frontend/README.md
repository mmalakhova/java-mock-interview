# JavaBloom — React frontend

Node.js 22+. Из корня: cd frontend, npm install, npm test, npm run dev. Для production: npm run build, npm run preview.

React реализует обзор, теорию, практику, тесты, карточки, повторение, моки, шесть симуляторов, три журнала и резервное копирование. Каталог и банки извлекаются при сборке из корневого index.html с прежними ID. Оригинальный HTML остаётся источником данных и аварийной копией (legacy.html).

Прежние ключи localStorage сохранены. Не редактируйте одновременно старую и новую версии в разных вкладках. При смене домена нужен экспорт/импорт JSON.

Для публикации React выберите Settings → Pages → Source → GitHub Actions, затем запустите workflow Deploy JavaBloom. Vite собирает с относительным base. До смены источника Pages корневой HTML продолжает обслуживаться как прежде.
