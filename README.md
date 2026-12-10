# Java Interview Studio

Интерактивный тренажёр для подготовки к техническим собеседованиям на позиции Java Middle / Middle+ Backend Developer.

**[Открыть тренажёр на GitHub Pages](https://mmalakhova.github.io/java-mock-interview/)** (если публикация включена).

## Возможности

- Теория: вопросы, развёрнутые ответы, примеры кода и схемы.
- Тематические тесты с объяснениями и повторным прохождением ошибок.
- Мок-собеседования с таймером, случайной подборкой вопросов и самооценкой.
- Карточки и повторение слабых тем.
- Live Coding, System Design, Code Review и журнал собеседований.
- Интерактивные симуляторы многопоточности, баз данных и брокеров.
- Личный прогресс, заметки, избранное и история тренировок.
- Глобальный поиск, светлая и тёмная темы, адаптивный интерфейс.

## Учебная программа

| Раздел | Содержание |
| --- | --- |
| Java Core | ООП, коллекции, generics, Stream API, JVM |
| Concurrency | JMM, happens-before, volatile, CAS, блокировки, пулы, CompletableFuture |
| Spring | IoC/DI, lifecycle, Boot, MVC, AOP, Security, транзакции |
| Базы данных | SQL, PostgreSQL, ACID, MVCC, индексы, JDBC, JPA, Hibernate |
| Build & Testing | Maven, Gradle, JUnit, Mockito, Testcontainers |
| Message Brokers | Kafka, RabbitMQ, гарантии доставки, репликация |
| Networking | HTTP, TCP, TLS, REST |
| DevOps | Docker, Kubernetes, CI/CD, мониторинг |
| HighLoad | Распределённые системы, отказоустойчивость, архитектурные паттерны |
| Практика | Live Coding, System Design, Code Review |

### Kafka и RabbitMQ: Deep Dive

- Kafka Producer: сериализация, партиционирование, RecordAccumulator, batching, Sender, idempotence, транзакции.
- Kafka Consumer: poll/fetch, offsets, координатор, rebalance, heartbeat, lag.
- Kafka Broker: сегменты журнала, page cache, ISR, HW, LSO, KRaft, репликация, масштабирование.
- RabbitMQ Publisher: AMQP, connection/channel, exchange, routing, publisher confirms.
- RabbitMQ Consumer: ACK/NACK, prefetch, redelivery, DLX/DLQ.
- RabbitMQ Broker: Erlang/OTP, classic и quorum queues, Raft, Streams, flow control.
- Spring Kafka, Spring AMQP, Transactional Outbox, идемпотентность и production-сценарии.

## Запуск

Скачайте `index.html` и откройте его в браузере или клонируйте репозиторий:

```bash
git clone https://github.com/mmalakhova/java-mock-interview.git
cd java-mock-interview
```

Сборка, установка зависимостей и запуск бэкенда не требуются.

## Архитектура и хранение данных

HTML, CSS и JavaScript собраны в одном файле `index.html`. Прогресс хранится в `localStorage` браузера и не синхронизируется автоматически между устройствами. Для переноса используйте экспорт и импорт JSON в настройках.

## Как заниматься

1. Выберите тему и ответьте на вопрос самостоятельно.
2. Сверьтесь с объяснением и отметьте освоенность.
3. Пройдите тест и повторите ошибки.
4. Закрепите материал карточками и симуляторами.
5. Проведите мок-собеседование.

Симуляторы представляют собой учебные модели, а развёрнутые ответы оцениваются самостоятельно.

## Roadmap

- [ ] PWA и офлайн-кеширование.
- [ ] Авторизация и синхронизация прогресса.
- [ ] Расширение банка вопросов и практических заданий.
- [ ] Персональный план повторения слабых тем.

## Полезные источники

- [Java Language Specification](https://docs.oracle.com/javase/specs/)
- [Spring Documentation](https://docs.spring.io/)
- [PostgreSQL](https://www.postgresql.org/docs/)
- [Apache Kafka](https://kafka.apache.org/documentation/)
- [RabbitMQ](https://www.rabbitmq.com/docs)
- [sobes.tech](https://sobes.tech/)
