# 🎨 PixelForge — Веб-редактор зображень

**Курсова робота** — повнофункціональний веб-додаток для обробки зображень з мікросервісною архітектурою, натхненний Adobe.

## Вимоги (Requirements)

### Функціональні вимоги
1. Система повинна забезпечувати створення базових геометричних фігур на робочому полотні.
2. Можливість редагування вже існуючих векторних об'єктів (зміна розміру, кольору, позиції).
3. Система повинна дозволяти імпорт растрових зображень з локального комп'ютера на полотно.
4. Можливість об'єднання фігур у групи та їх збереження у внутрішню колекцію системи.
5. Наявність функції швидкого скидання робочого простору та розташування панелей до стану за замовчуванням.

### Нефункціональні вимоги
1. Продуктивність: додаток має рендерити графіку та переміщувати вікна з частотою оновлення не менше 60 FPS.
2. Зручність (Usability): інтерфейс має дозволяти приховувати або вільно переміщувати панелі інструментів.
3. Ергономіка: підтримка загальноприйнятих гарячих клавіш (Ctrl+C, Ctrl+V, Delete, Shift).
4. Архітектура: додаток має бути реалізований як Single Page Application (SPA).
5. Надійність: стан сесії та розташування вікон повинні автоматично зберігатися.

## ✨ Особливості

### Авторські ідеї
- 🧩 **Puzzle Toolbar** — інструменти у вигляді пазлів з drag-and-drop та snap-з'єднанням
- 📦 **Система колекцій** — збереження груп об'єктів у хмарному сховищі користувача
- 🔐 **Google OAuth** — авторизація через Google (Firebase Auth)

### Photoshop-подібні можливості
- 🖌 Малювання (пензель, олівець, гумка)
- 📐 Фігури (прямокутник, еліпс, лінія, полігон)
- 📝 Текст (з налаштуванням шрифту, розміру, стилю)
- 🎨 Шари (layers) з blend modes та opacity
- ↩ Undo / Redo
- 🔍 Zoom та панорамування
- 🖼 Імпорт/експорт зображень (PNG, JPEG, WebP)
- 🎛 Фільтри та корекція (яскравість, контраст, blur, sharpen та ін.)

## 🏗 Архітектура

Проєкт побудований на **мікросервісній архітектурі** з 5 сервісами:

| Сервіс | Порт | Опис |
|--------|------|------|
| **API Gateway** | 3000 | Маршрутизація, JWT валідація, rate limiting |
| **Auth Service** | 3001 | Google OAuth (Firebase), управління користувачами |
| **Image Processing** | 3002 | Фільтри, корекція, трансформації (Sharp) |
| **Collections Service** | 3003 | CRUD колекцій, MinIO сховище |
| **Export Service** | 3004 | Конвертація форматів (PNG/JPEG/WebP) |

### Інфраструктура
- **MongoDB** — база даних
- **Redis** — кешування та сесії
- **MinIO** — S3-сумісне файлове сховище
- **Docker Compose** — оркестрація

## 🛠 Стек технологій

### Frontend
- React 18 + TypeScript + Vite
- Fabric.js 7 (canvas engine)
- Zustand (state management)
- Vanilla CSS (design system)

### Backend
- Node.js + Express.js
- Sharp (image processing)
- Mongoose (MongoDB ODM)
- Firebase Admin SDK
- MinIO Client

## 🚀 Запуск

### Локальна розробка (Frontend)
```bash
cd frontend
npm install
npm run dev
```

### Docker Compose (все разом)
```bash
docker-compose up --build
```

### Змінні оточення
Скопіюйте `.env` та налаштуйте:
- Firebase конфігурацію (`FIREBASE_PROJECT_ID`, `FIREBASE_API_KEY`)
- MinIO credentials
- MongoDB URI

## 📁 Структура проєкту

```
├── docker-compose.yml
├── .env
├── frontend/              # React + Vite додаток
│   └── src/
│       ├── components/    # UI компоненти
│       ├── stores/        # Zustand stores
│       ├── services/      # API та Firebase
│       ├── types/         # TypeScript типи
│       └── utils/         # Утиліти
├── services/
│   ├── api-gateway/       # Express Gateway
│   ├── auth-service/      # Firebase Auth
│   ├── image-processing/  # Sharp Filters
│   ├── collections/       # MongoDB CRUD
│   └── export-service/    # Format Converter
└── docs/                  # Документація
```

## 📋 API Endpoints

### Auth (`/api/auth`)
- `POST /auth/login` — вхід через Firebase token
- `GET /auth/profile` — профіль користувача
- `PUT /auth/profile` — оновлення профілю

### Image Processing (`/api/process`)
- `POST /process/filter` — фільтри (blur, sharpen, grayscale, sepia, invert, noise)
- `POST /process/adjust` — корекція (brightness, contrast, saturation, hue)
- `POST /process/transform` — трансформації (resize, crop, rotate, flip)

### Collections (`/api/collections`)
- `GET /collections` — список колекцій
- `POST /collections` — створити колекцію
- `GET /collections/:id` — отримати колекцію
- `PUT /collections/:id` — оновити
- `DELETE /collections/:id` — видалити

### Export (`/api/export`)
- `POST /export/png` — експорт у PNG
- `POST /export/jpeg` — експорт у JPEG
- `POST /export/webp` — експорт у WebP
- `POST /export/project` — зберегти проєкт (.pixelforge)

