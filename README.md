# MindCare — сервис анонимной психологической поддержки

Курсовой проект: анонимные консультации с психологом, психологические тесты,
личный кабинет и панель психолога.

**Ветка `28` — Лабораторная работа №8: контейнеризация с Docker.**
Backend, frontend и MongoDB упакованы в контейнеры и запускаются одной командой
`docker compose up --build`. Frontend собирается многоэтапно и отдаётся через Nginx,
который же проксирует REST API и WebSocket на backend.

| Ветка | Содержание |
|-------|------------|
| `lab21` … `24` | REST API, PostgreSQL/Sequelize, JWT + роли, состояние в React |
| `25` | ЛР5: React-клиент, интеграция с REST API |
| `26` | Доработка сайта + ЛР6: MongoDB / Mongoose |
| `27` | ЛР7: WebSocket / Socket.IO — чат, уведомления, присутствие |
| **`28`** | **ЛР8: Docker — Dockerfile, многоэтапная сборка, Docker Compose** |

## Возможности сайта

- **Регистрация и вход** (JWT, bcrypt). Клиент выбирает псевдоним — психолог видит только его, email скрыт.
- **Главная**: вопрос «Как вы себя чувствуете?» с подсказкой, с чего начать, темы, рекомендованные консультации, дыхательное упражнение, отзывы, частые вопросы.
- **Каталог консультаций**: поиск, фильтр по темам (тегам) и цене, сортировка, рейтинг, карточка специалиста.
- **Запись на консультацию**: выбор дня и свободного часового слота (занятое время недоступно), формат — чат, звонок или видео, комментарий; отмена в кабинете.
- **Отзывы**: один отзыв на пользователя, его можно изменить.
- **Психологические тесты**: тревожность (GAD-7), депрессия (PHQ-9), выгорание, качество сна — пошаговое прохождение (можно клавишами 1–4), подсчёт баллов, рекомендации, сравнение с прошлым результатом. При тревожных ответах показываются контакты экстренной помощи.
- **Дневник настроения**: оценка дня, чувства, заметка; график за 14 дней и сводка за месяц.
- **Анонимные вопросы психологу**: живой чат на WebSocket — мгновенная доставка, «печатает…», статус «в чате», история в MongoDB.
- **Уведомления в реальном времени**: новый вопрос в очереди, ответ психолога, новая запись, подтверждение или отмена записи.
- **Самопомощь**: экстренные номера, анимированное дыхание 4-4-6, заземление 5-4-3-2-1, быстрые способы успокоиться.
- **Специалисты**: публичные анкеты психологов (опыт, метод, образование, темы, рейтинг) и их консультации.
- **Личный кабинет клиента**: обзор, записи, дневник, история тестов с динамикой, настройки профиля и пароля.
- **Рабочее место психолога**: своё расписание с подтверждением записей, общая очередь анонимных вопросов («взять в работу»), свои консультации (компонент ЛР5 с optimistic updates и повтором запросов), редактирование анкеты.
- **Администрирование**: статистика сервиса, добавление и отключение психологов, весь каталог с назначением психолога, все записи.
- Светлая и тёмная тема, адаптивная вёрстка, всплывающие уведомления о действиях.

## Роли

| Роль | Как появляется | Что доступно |
|------|----------------|--------------|
| **Клиент** (`user`) | Регистрируется сам на сайте | Запись, отзывы, тесты, дневник, анонимные вопросы, личный кабинет |
| **Психолог** (`psychologist`) | Аккаунт создаёт администратор | Свои консультации и расписание, очередь вопросов, переписка только по взятым обращениям, своя анкета |
| **Администратор** (`admin`) | Создаётся сидером | Психологи, весь каталог, все записи, статистика. **Переписку клиентов не видит** — она конфиденциальна |

Права проверяются на сервере (middleware `requireRole`), а не только в интерфейсе:
клиент не может создать консультацию, психолог не может изменить чужую, администратор
не может прочитать обращение. Отключённый администратором психолог не может войти.

## Запуск в Docker (ветка 28)

Нужен только Docker Desktop (или Docker Engine + Compose v2). Node.js и MongoDB
на компьютере не требуются.

```bash
cp .env.example .env        # задать JWT_SECRET; остальное можно оставить по умолчанию
docker compose up --build   # или docker-compose up --build
```

| Адрес | Что открывается |
|-------|-----------------|
| http://localhost | сайт (Nginx отдаёт сборку React) |
| http://localhost/api/health | API через reverse-proxy Nginx |
| http://localhost:5000/api/health | backend напрямую |
| http://127.0.0.1:8081 | mongo-express, логин и пароль — `ME_USER` / `ME_PASSWORD` |

Демо-данные создаёт одноразовый сервис `seed` при каждом запуске (повторно ничего
не дублирует). Учётные записи — в таблице «Демо-аккаунты» ниже.

### Сервисы

| Сервис | Образ | Порт на хосте | Сети |
|--------|-------|---------------|------|
| `db` | `mongo:7` | — (наружу не открыт) | `backend-net` |
| `backend` | собирается из `./Dockerfile` | `5000` | `backend-net`, `frontend-net` |
| `seed` | тот же образ, что у backend | — | `backend-net` |
| `frontend` | собирается из `./psychology-client/Dockerfile` | `80` | `frontend-net` |
| `mongo-express` | `mongo-express:1.0.2` | `127.0.0.1:8081` | `backend-net`, `admin-net` |

```
браузер ──► :80  frontend (Nginx) ──/api, /socket.io──► backend:5000 ──► db:27017
                                       frontend-net             backend-net (internal)
```

### Дополнительные требования

- **Переменные окружения из `.env`** — Compose подставляет `JWT_SECRET`, `MONGO_ROOT_USER`,
  `MONGO_ROOT_PASSWORD`, `MONGO_DB` и порты из файла `.env` (шаблон — `.env.example`).
  Сам `.env` в образ не попадает (`.dockerignore`).
- **Healthcheck** — у `db` (`mongosh ping`), `backend` (`GET /api/health`) и `frontend`.
  Backend стартует только после `service_healthy` базы, frontend — после `service_healthy` backend.
- **Reverse-proxy Nginx** — `psychology-client/nginx.conf`: статика React, проксирование
  `/api/` и `/socket.io/` (с заголовками `Upgrade`/`Connection` для WebSocket).
  Клиент собирается с `VITE_API_URL=/api`, поэтому работает с любого адреса без CORS.
- **Изоляция сетей** — `backend-net` объявлена `internal: true`: у MongoDB нет выхода
  в интернет и она недоступна с хоста; frontend не видит базу напрямую.
- **mongo-express** — веб-интерфейс к базе, опубликован только на `127.0.0.1`
  и закрыт логином и паролем.

### Полезные команды

```bash
docker ps                                   # запущенные контейнеры
docker compose logs -f backend              # логи сервиса
docker compose exec backend sh              # оболочка внутри контейнера
docker compose exec db mongosh -u mindcare -p mindcare_pass
docker compose run --rm seed node scripts/seed.js --reset   # пересоздать демо-данные
docker compose down                         # остановить (данные в томе mongo-data сохраняются)
docker compose down -v                      # остановить и удалить том с базой
```

### Доступ к Docker Hub

Если Docker Hub недоступен, в настройках Docker Desktop (*Settings → Docker Engine*)
или в `/etc/docker/daemon.json` добавьте зеркала и перезапустите Docker:

```json
{ "registry-mirrors": ["https://mirror.gcr.io", "https://dockerhub.timeweb.cloud"] }
```

Используемые базовые образы: `node:22-alpine`, `nginx:1.27-alpine`, `mongo:7`,
`mongo-express:1.0.2`.

## Запуск без Docker (ветка 27)

Требуется Node.js 20+.

### 1. MongoDB

**Вариант A — MongoDB Atlas (по заданию):**
1. Зарегистрируйтесь на <https://www.mongodb.com/cloud/atlas>, создайте бесплатный кластер **M0**.
2. *Database Access* → создайте пользователя БД и пароль.
3. *Network Access* → добавьте свой IP (или `0.0.0.0/0` для учебных целей).
4. *Connect → Drivers* → скопируйте строку подключения `mongodb+srv://...`.

**Вариант B — локально:** установите MongoDB Community Edition, строка подключения `mongodb://127.0.0.1:27017`.

### 2. Сервер

```bash
git clone -b 27 https://github.com/Z-latka/itivp4kurs.git
cd itivp4kurs
npm install
cp .env.example .env      # затем впишите MONGO_URI и JWT_SECRET
npm run seed              # демо-данные (npm run seed:reset — пересоздать)
npm run dev               # http://localhost:3000/api и Socket.IO на том же порту
```

Переменные окружения (`.env`):

| Переменная | Значение |
|------------|----------|
| `MONGO_URI` | Строка подключения из Atlas (*Connect → Drivers*) или `mongodb://127.0.0.1:27017` для локальной MongoDB |
| `MONGO_DB` | Имя базы данных, по умолчанию `mindcare` |
| `MONGO_DNS` | Необязательно. Если при подключении к Atlas ошибка `querySrv ETIMEOUT`, укажите `8.8.8.8,1.1.1.1` |
| `JWT_SECRET` | Длинная случайная строка для подписи токенов |
| `JWT_EXPIRES_IN` | Срок действия токена, например `12h` |

Если сеть (VPN, прокси, корпоративная сеть) блокирует DNS-запросы и подключение
к Atlas падает с ошибкой `querySrv EREFUSED` или `queryTxt EREFUSED`, используйте
стандартную строку подключения вместо `mongodb+srv://` — в ней адреса узлов кластера
указаны явно, и особые DNS-запросы не нужны:

```
MONGO_URI=mongodb://<user>:<password>@<узел-00>:27017,<узел-01>:27017,<узел-02>:27017/?tls=true&replicaSet=<имя-набора-реплик>&authSource=admin&retryWrites=true&w=majority
```

Адреса узлов и имя набора реплик видны в Atlas: *Database → Clusters → Cluster0 → Overview*
(раздел с узлами кластера), либо их можно получить запросами
`https://dns.google/resolve?name=_mongodb._tcp.<кластер>.mongodb.net&type=SRV` и
`https://dns.google/resolve?name=<кластер>.mongodb.net&type=TXT`.

### 3. Клиент

```bash
cd psychology-client
npm install
npm run dev               # http://localhost:5173
```

В режиме разработки Vite пересылает `/api` и `/socket.io` на `http://127.0.0.1:3000`.
Если сервер запущен на другом порту, в `psychology-client/.env` укажите
`API_PROXY_TARGET=http://127.0.0.1:5000`. Для отдельного размещения клиента
адреса задаются при сборке в `VITE_API_URL` и `VITE_SOCKET_URL`.

### Демо-аккаунты (создаёт `npm run seed`)

| Роль | Email | Пароль |
|------|-------|--------|
| Администратор | `admin@mindcare.by` | `Admin123!` |
| Клиент | `demo@mindcare.by` | `Demo123!` |
| Психолог — Мария Соколова | `maria@mindcare.by` | `Psy123!` |
| Психолог — Анна Ковалёва | `anna@mindcare.by` | `Psy123!` |
| Психолог — Игорь Лебедев | `igor@mindcare.by` | `Psy123!` |
| Психолог — Ольга Миронова | `olga@mindcare.by` | `Psy123!` |

При регистрации через сайт роль всегда `user`. Психологов добавляет администратор.

## Структура (ветка 28)

```
Dockerfile                образ backend (node:22-alpine, npm ci --omit=dev, HEALTHCHECK)
docker-compose.yml        db, backend, seed, frontend, mongo-express; том mongo-data; сети
.dockerignore             что не попадает в образ (node_modules, .env, клиент)
psychology-client/
  Dockerfile              многоэтапная сборка: node (vite build) → nginx
  nginx.conf              статика + reverse-proxy /api и /socket.io
db.js                     подключение mongoose.connect(process.env.MONGO_URI)
models/
  User.js                 роль; вложенные profile{} и specialist{} (анкета психолога);
                          массивы testResults[] и moods[]
  Consultation.js         ссылка psychologist → User; массив tags[] и отзывы reviews[]
  Booking.js              ссылки на клиента, консультацию и психолога → populate
  Question.js             обращение: ссылка на психолога + вложенная переписка messages[]
  toJSON.js               виртуальное поле id, скрытие passwordHash
middleware/auth.js        JWT и проверка ролей requireRole(...)
routes/                   auth, consultations, bookings, tests, questions, moods,
                          psychologists (публичные анкеты), admin
data/tests.js             банк тестов и подсчёт баллов
socket/index.js           Socket.IO: проверка JWT, комнаты, чат, typing, присутствие, онлайн
scripts/seed.js           демо-данные и создание индексов
psychology-client/src/socket/
  SocketProvider.jsx      одно соединение на пользователя, переподключение, уведомления
  context.js              хуки useSocket() и useSocketEvent(event, handler)
test.rest                 запросы для проверки API в VS Code (REST Client)
postman/                  та же проверка в виде коллекции Postman
```

## REST API

Базовый URL: `http://localhost:3000/api`. 🔒 — нужен заголовок `Authorization: Bearer <token>`,
🩺 — психолог или администратор, 👑 — только администратор.

### CRUD консультаций (методы Mongoose)

| Метод | Путь | Mongoose |
|-------|------|----------|
| GET | `/consultations` (`?tag=`, `?search=`, `?maxPrice=`, `?psychologist=`) | `Model.find(filter).populate("psychologist")` |
| GET | `/consultations/:id` | `Model.findById(id).populate("psychologist")` |
| POST 🩺 | `/consultations` | `Model.create(body)` (психолог создаёт только себе) |
| PUT 🩺 | `/consultations/:id` | `Model.findByIdAndUpdate(id, body, { returnDocument: "after" })`¹; психолог — только свои |
| DELETE 🩺 | `/consultations/:id` | `Model.findByIdAndDelete(id)` — возвращает удалённый документ, каскадно удаляет записи |

¹ В Mongoose 9 опция `{ new: true }` объявлена устаревшей; `returnDocument: "after"` — её прямой эквивалент.

### Работа с вложенными структурами

| Метод | Путь | Операция MongoDB |
|-------|------|------------------|
| POST 🔒 | `/consultations/:id/reviews` | `$push` отзыва в массив `reviews` |
| PATCH 🔒 | `/consultations/:id/reviews/:reviewId` | изменение элемента массива по месту: `$elemMatch` + позиционный `$` (`"reviews.$.rating"`) |
| DELETE 🔒 | `/consultations/:id/reviews/:reviewId` | `$pull` из массива |
| POST 🩺 | `/consultations/:id/tags` | `$addToSet` + `$each` (без дубликатов) |
| DELETE 🩺 | `/consultations/:id/tags/:tag` | `$pull` из массива строк |
| GET | `/consultations?tag=тревога` | поиск «массив содержит значение» |
| GET | `/consultations/stats/tags` | aggregation pipeline: `$unwind → $group → $sort → $project` |
| POST 🔒 | `/questions/:id/messages` | `$push` в `messages` + `$set` статуса одной операцией |
| POST | `/tests/:id/submit` | `$push` результата во вложенный `user.testResults` |
| PUT 🔒 | `/auth/profile` | изменение вложенного документа `profile.nickname` / `profile.city` |
| POST 🔒 | `/moods` | запись дневника: если дата уже есть — обновление элемента по `$`, иначе `$push` |
| GET 🔒 | `/moods` | записи и сводка: `$unwind` + `$facet` (среднее, частые чувства) |
| DELETE 🔒 | `/moods/:id` | `$pull` записи из массива `moods` |
| GET | `/consultations/reviews/latest` | последние отзывы: `$unwind` по вложенным `reviews` + `$sort` + `$limit` |

### Остальные маршруты

| Метод | Путь | Описание |
|-------|------|----------|
| POST | `/auth/register`, `/auth/login` | регистрация / вход, возвращают `token` и `user` |
| GET/PUT 🔒 | `/auth/profile` | профиль |
| POST 🔒 | `/bookings` | запись на консультацию (только клиент; занятое время психолога → 409) |
| GET 🔒 | `/bookings/my` | мои записи (вложенный `populate`: консультация → психолог) |
| PATCH 🔒 | `/bookings/:id/cancel` | отмена |
| GET 🩺 | `/bookings` | расписание: психологу — свои записи, администратору — все |
| PATCH 🩺 | `/bookings/:id/status` | смена статуса (психолог — только своих записей) |
| GET | `/tests`, `/tests/:id` | список тестов, вопросы |
| GET 🔒 | `/tests/results/my` | история тестов |
| POST 🔒 | `/questions` | новое анонимное обращение (только клиент) |
| GET 🔒 | `/questions/my`, `/questions/:id` | мои обращения, переписка |
| GET 🩺 | `/questions?scope=queue\|mine` | очередь и обращения психолога |
| POST 🩺 | `/questions/:id/assign` | взять обращение (атомарно: `findOneAndUpdate` с условием `psychologist: null`) |
| PATCH 🔒 | `/questions/:id/close` | закрыть обращение |
| GET | `/psychologists`, `/psychologists/:id` | анкеты специалистов + сводка по консультациям (`$group`) |
| GET/POST/PATCH 👑 | `/admin/psychologists` | список, создание, правка и отключение психологов |
| GET 👑 | `/admin/stats` | статистика: `$group` по ролям и статусам, популярные консультации через `$lookup` |
| GET | `/consultations/:id/slots` | занятое время консультации (для выбора свободного слота) |
| GET 🔒 | `/moods/feelings` | справочник чувств для дневника |
| GET | `/stats`, `/health` | статистика, состояние сервера |

Ошибки: неверный ObjectId → 400, нарушение схемы (`required`, `min/max`, `enum`) → 400,
дубликат уникального индекса → 409, нет доступа → 401/403, не найдено → 404.

## WebSocket (Socket.IO)

Сервер Socket.IO работает на том же HTTP-сервере, что и Express (`http.createServer(app)`).
Клиент подключается после входа и передаёт JWT в `auth.token`; без действующего токена
middleware `io.use` отклоняет подключение, отключённый психолог подключиться не может.

```
Браузер клиента ──┐                       ┌── комната user:<id>       личные уведомления
                  │  WebSocket (Socket.IO) ├── комната role:<роль>     уведомления роли
Браузер психолога ┼──────────────────────►├── комната question:<id>   чат обращения
                  │                        └── MongoDB: Question.messages[]
Администратор ────┘                            (история переписки)
```

### События

| Событие | Направление | Назначение |
|---------|-------------|------------|
| `connect` / `disconnect` | автоматически | статус соединения в шапке, тост о потере и восстановлении связи |
| `question:join` | клиент → сервер, ack | войти в комнату обращения (проверка доступа), в ответе — кто уже в чате |
| `question:leave` | клиент → сервер | выйти из комнаты |
| `chat:message` | клиент → сервер, ack | сообщение: проверка длины и частоты, `$push` в MongoDB, рассылка в комнату |
| `chat:message` | сервер → комната | новое сообщение у всех участников обращения |
| `chat:typing` | клиент → сервер → комната | «печатает…» без отправки текста (`socket.to(room)` — кроме отправителя) |
| `chat:presence` | сервер → комната | собеседник подключился или вышел из чата (в том числе при разрыве соединения) |
| `chat:assigned`, `chat:closed` | сервер → комната | обращение взято психологом или закрыто |
| `notification` | сервер → `user:<id>` / `role:<роль>` | личные уведомления: новый вопрос, ответ, запись, смена статуса записи |
| `online:get`, `online` | администратор ↔ сервер | сколько пользователей сейчас на сайте по ролям |

Ограничения: сообщение до 5000 символов, не более 8 сообщений за 10 секунд с одного
соединения, размер пакета `maxHttpBufferSize` — 20 КБ. Если соединения нет, страница
переписки переходит на опрос REST API раз в 15 секунд и отправляет сообщения через REST.

### Проверка в двух окнах

1. Запустите сервер и клиент, войдите в одном окне как клиент (`demo@mindcare.by`),
   во втором — как психолог (`maria@mindcare.by`). Окна должны быть разными
   профилями браузера (или обычное и инкогнито), чтобы токены не смешались.
2. Откройте у обоих обращение «Не могу уснуть перед экзаменами»: внизу появится
   «… сейчас в чате», при наборе текста у собеседника — «… печатает…».
3. Отправьте сообщение (`Ctrl+Enter`) — оно сразу появится во втором окне.
4. Уйдите со страницы в одном окне — во втором появится уведомление «… вышел из чата».
5. Войдите как администратор: на вкладке «Обзор» видно, сколько пользователей сейчас онлайн.

## PostgreSQL vs MongoDB: одни и те же данные

| Данные | PostgreSQL (коммит `7244a9b`) | MongoDB (ветка 26) |
|--------|-----------------------|--------------------|
| Отзывы | таблица `Reviews` (FK `consultationId`, `userId`), рейтинг — `JOIN` + `AVG` + `GROUP BY` | массив `reviews[]` внутри документа консультации, рейтинг считается из документа |
| Переписка | таблицы `Questions` + `Messages`, чтение через `JOIN` | массив `messages[]` внутри обращения, читается одним запросом |
| Результаты тестов | таблица `TestResults` (FK `userId`) | массив `testResults[]` в документе пользователя |
| Дневник настроения | таблица с FK `userId` и уникальной парой (`userId`, `date`) | массив `moods[]` в документе пользователя |
| Профиль | колонки в `Users` | вложенный документ `profile { nickname, city, about }` |
| Теги | отдельная таблица связи (many-to-many) | массив строк `tags[]` с индексом |
| Записи | таблица `Bookings` с FK | отдельная коллекция со ссылками `ref` + `populate` |
| Психолог консультации | FK `psychologistId` → `Users` + `JOIN` | ссылка `psychologist` (ObjectId) + `populate`; анкета — вложенный документ `specialist` в пользователе |
| Схема | миграции `sequelize-cli` | схема Mongoose в коде, без миграций |
| Каскад | `ON DELETE CASCADE` в БД | хук `post("findOneAndDelete")` в модели |

Пример документа консультации в MongoDB:

```json
{
  "_id": "6af37f163d466a3393f06a54",
  "topic": "Тревожность и панические атаки",
  "duration": 60,
  "price": 120,
  "psychologist": "6af37f163d466a3393f06a50",
  "tags": ["тревога", "паника", "кпт"],
  "reviews": [
    {
      "_id": "6af37f163d466a3393f06a55",
      "user": "6af37f163d466a3393f06a50",
      "nickname": "Тихий Лис",
      "rating": 5,
      "comment": "Спокойная атмосфера, получил(а) конкретные упражнения.",
      "createdAt": "2026-11-10T20:31:50.000Z"
    }
  ],
  "createdAt": "2026-11-10T20:31:50.000Z",
  "updatedAt": "2026-11-10T20:31:50.000Z"
}
```

Те же данные в PostgreSQL заняли бы строки в трёх таблицах (`Consultations`,
`Reviews`, `Users`) плюс таблицу тегов, а для показа страницы консультации
понадобился бы `JOIN`. Записи (`Booking`) в MongoDB оставлены отдельной
коллекцией: у них собственный жизненный цикл, их ищут независимо от консультации
(«все записи на сегодня»), и их число не ограничено — вложение в документ
консультации привело бы к его неограниченному росту.

## Проверка API в VS Code (REST Client)

1. Установите в VS Code расширение **REST Client** (автор Huachao Mao).
2. Запустите сервер (`npm run dev`) и откройте файл `test.rest`.
3. Над каждым запросом есть надпись **Send Request** — нажмите её
   (или поставьте курсор в запрос и нажмите `Ctrl+Alt+R`). Ответ откроется справа.
4. Выполняйте запросы сверху вниз. Первыми идут три входа: администратор, клиент
   и психолог. Строки `# @name …` — это имена запросов для расширения: токены и
   `id` созданной консультации, отзыва, записи и обращения подставляются из их
   ответов автоматически, копировать ничего не нужно.

Файл содержит 41 запрос: CRUD консультаций, ошибки валидации и доступа (400, 403, 404),
работу с вложенными массивами (`$push`, позиционный `$`, `$pull`, `$addToSet`),
агрегацию, роли, записи, тесты, дневник настроения и обращения. Последний запрос
удаляет созданную консультацию и проверяет, что она больше не находится (404).

Та же проверка есть в виде коллекции Postman: `postman/MindCare-MongoDB.postman_collection.json`.

## Версия сайта на PostgreSQL

Доработанный сайт до перехода на MongoDB сохранён в истории ветки 26,
в коммите «Полноценный сайт MindCare» (`7244a9b`):

```bash
git checkout 7244a9b
npm install
npx sequelize-cli db:migrate
npx sequelize-cli db:seed --seed 20261110101000-admin-and-catalog.js
npm run dev
```

Параметры подключения — в `config/config.js`. Вернуться к MongoDB: `git checkout 26`.
