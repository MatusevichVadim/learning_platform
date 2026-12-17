# Структурный аудит проекта — 09.12.2026

Инструмент: `deslop-please` (идея: **глубокие модули, узкие интерфейсы**)
и локальный `structure_report.py` (stdlib-порт его проверок для Windows).

```powershell
python .opencode\skills\code-structure\scripts\structure_report.py .
```

## Замер после рефакторинга

```
152 исходных файла (68 py, 84 ts/js), 18 197 строк
ERROR-находок: 0
module-cycle: нет
```

Файлов длиннее 700 строк нет. Остался только один warn-уровень (400–700 строк):

| Строк | Файл | Почему оставлено |
|---:|---|---|
| 406 | `backend/tests/verify_optimizations.py` | служебный скрипт проверки, не рантайм-код |

Широкие интерфейсы остались только у агрегаторов API-слоя:
`api/teacher.ts` (20 функций), `api/admin.ts` (16), `api/content.ts` (10).
Это осознанно: один домен = один плоский модуль API, страницы импортируют
из барреля `../api`, а не из внутренностей.

Широкие директории: `backend` (25 файлов), корень (12), `backend/app` (12).
Причина прежняя — исторические `migrate_*.py` / `check_db.py` / `inspect_db.py`
продублированы в корне и `backend/`. **Уборка выполнена 17.12.2026**: старые
скрипты и дубли миграций удалены, обслуживающие скрипты собраны в
`backend/scripts/`, проверки — в `backend/tests/`, бэкапы — в `backend/backups/`.

## Что сделано

### 1. Backend: два «богатыря» разобраны на пакеты

| Было | Стало |
|---|---|
| `routers/admin.py` — 1246 строк, 42 публичные функции | `routers/admin/`: `__init__`, `common`, `users`, `user_card`, `classes`, `submissions`, `languages`, `lessons`, `tasks` (макс. 258 строк) |
| `routers/teacher.py` — 754 строки, 20 функций | `routers/teacher/`: `__init__`, `common`, `classes`, `students`, `content`, `submissions` (макс. 352 строки) |

URL и семантика не менялись: проверено сравнением снимка `app.routes`
(81 API-маршрут, 41 админский) до и после + smoke-тестами через `TestClient`
на копиях БД (вход админа и учителя, все вкладки, фильтры, CSV-экспорт,
`POST /recompute-ratings`).

### 2. Frontend: страницы разложены на вид + хуки

| Было | Стало |
|---|---|
| `api.ts` — 479 строк, 55 экспортов | `api/{client,types,auth,content,profile,teacher,admin,index}.ts`, повторяющийся `CardData` — один раз в `types.ts` |
| `pages/TeacherDashboard.tsx` — 1503 | `pages/TeacherDashboard.tsx` (шелл, 180) + `pages/teacher/{LessonsTab,ResultsTab,ResultsTable,SubmissionReviewModal,ManagementTab,StudentFormModals,useTeacherResults,useTeacherStudents,types}` |
| `pages/admin/TasksTab.tsx` — 1072 | `TasksTab.tsx` (шелл) + `admin/tasks/{TaskPicker,TaskFields,DescriptionField,QuizOptionsEditor,CodeTestsEditor,TaskDialogs,MarkdownHelpModal,useTaskEditor,useTaskOrder,types}` |
| `pages/admin/SubmissionsTab.tsx` — 747 | `SubmissionsTab.tsx` (шелл) + `admin/submissions/{SubmissionsFilters,SubmissionsTable,SubmissionModal,DeleteSubmissionDialog,useSubmissionsPage,types}` |
| `pages/LessonDetail.tsx` — 777 | `LessonDetail.tsx` (шелл) + `pages/lesson/{QuizChoices,TaskResultFeedback,AdditionalInfoModal,markdownComponents,useLessonProgress,types}` |
| `pages/admin/UsersTab.tsx` — 638 | `UsersTab.tsx` (шелл) + `admin/users/{UsersTable,UserFormModal,UserDialogs,useUsersAdmin,types}` |
| `pages/admin/LessonsTab.tsx` — 625 | `LessonsTab.tsx` (шелл) + `admin/lessons/{LessonsTable,AdditionalInfoEditor,useLessonsEditor,types}` |
| `pages/admin/UserSubmissions.tsx` — 436 | `UserSubmissions.tsx` (шелл) + `admin/userSubmissions/{UserSubmissionsTable,ReviewSubmissionModal,useUserSubmissions,types}` |

Правило разделения: **хук владеет состоянием и API, компонент — только вид.**
Хуки ничего не знают о разметке, страницы не знают об `axios` (кроме админских
табов, где пока остались прямые вызовы).

### 3. Дедупликация, найденная по ходу

- `CardData` был объявлен трижды (admin, teacher, types) → один тип в `api/types.ts`.
- Расчёт статистики карточки был скопирован в `profile.py`, `admin/user_card.py` и
  `teacher/students.py`, из-за чего цифры расходились → единый `backend/app/stats.py`.
- Карточка пользователя (профиль + итоги занятия + «Подробнее» + график + решения)
  была скопирована в админке и у учителя → `components/UserCardContent.tsx`;
  `UserCardModal` и `UserCardButton` — только шеллы с `roleFallback`
  и необязательной кнопкой «Все решения».
- `StatCard`, `ResetPasswordModal` дублировались → `components/*`.
- Markdown-компоненты: три копии карты тегов → `lesson/markdownComponents.tsx`
  и `admin/markdownComponents.tsx` (разные размеры шрифтов — разные контексты).
- `MarkdownHelpModal` был буквально скопирован в двух админских вкладках → один.

### 4. Мёртвый код и скрытые баги

- `LessonDetail`: `hasCodeTests()` не вызывался ни разу — удалён.
- `LessonDetail`: два одинаковых эффекта «clamp activeIdx» — оставлен один;
  эффект сброса индекса был недостижим после эффекта восстановления — удалён.
- `admin/LessonsTab`: `selectedLessonId` устанавливался только в никуда — удалён.
- `TeacherDashboard`: `Set<unknown>` из `map(s => s.user_class)` давал 6 ошибок
  `Type 'unknown' is not assignable to type 'Key'` — типизированные
  `uniqueValues(list: Array<string | undefined>)` их убрали. `tsc --noEmit` — 0 ошибок.

## Проверка

```powershell
cd frontend; npx tsc --noEmit   # 0 ошибок (было 6)
npm run build                   # ok, бандл 1.11 MB / 344 kB gzip
python backend\compileall ...   # backend: compileall без ошибок
```

## Правила, чтобы не зарасти снова

- Новый файл > 400 строк — сигнал разделить по ответственности
  (вид / состояние / API / типы).
- Новый модуль с > 15 публичными функциями — проверить, не два ли это модуля.
- Дублирующаяся разметка (карточка, диалог, StatCard) — сразу в `components/`.
- Перед рефакторингом — схема «до/после»; после — повторный замер,
  `tsc --noEmit` и smoke-тест маршрутов.

## Про оригинальный `deslop-please`

Бинарь собирается из Rust (`cargo install deslop-please`) и публикуется только
под macOS/Linux. На этой машине нет ни cargo, ни рабочего WSL, поэтому
используется `structure_report.py`. Если появится Linux/macOS-окружение:

```bash
cargo install deslop-please
deslop-please --lang python
deslop-please --lang ts
```

Находки оригинала исправлять по тем же правилам, что в скиле `code-structure`.
