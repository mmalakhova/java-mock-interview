# JavaBloom · Java Interview Studio

Интерактивный тренажёр для подготовки к собеседованиям Java Middle / Middle+.

**[Открыть тренажёр](https://mmalakhova.github.io/java-mock-interview/)**

## Возможности

- 263 вопроса и задачи: Java Core, многопоточность, Spring, SQL/ORM, тестирование, Kafka/RabbitMQ, сети, DevOps и HighLoad.
- 107 тестовых вопросов, 92 карточки и шесть учебных симуляторов.
- Мок-собеседования с таймером, повторение, избранное, заметки.
- Live Coding, System Design, Code Review и три журнала собеседований.
- Глобальный поиск, адаптивный интерфейс, светлая и тёмная темы.

## Запуск

React, TypeScript, Vite, Tailwind CSS, локальные UI-компоненты. Node.js 22+.

```bash
cd frontend
npm install
npm run dev
npm test
npm run build
```

Исходный index.html остаётся источником учебных материалов и резервной версией. Прогресс хранится в localStorage; экспорт и импорт JSON позволяют перенести его между устройствами и доменами. Автоматической синхронизации нет.

Сборка: frontend/dist. Для публикации React выберите GitHub Actions в Settings → Pages и запустите Deploy JavaBloom из main.
