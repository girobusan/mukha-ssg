# Релиз Mukha SSG

Релиз пока выполняется локально; GitHub Actions для релиза не настроены.

## Правила

- Версия — по SemVer; тег — `vX.Y.Z` (для предрелиза, например,
  `v0.3.0-beta.1`).
- Тег ставится на релизный коммит, в котором версия в `package.json`
  совпадает с тегом и разделом `CHANGELOG.md`. Опубликованный тег не
  перемещается.
- Один собранный архив `releases/mukha.<версия>.dist.zip` загружается и в
  GitHub Releases, и в GitVerse Releases. Повторная сборка под каждую
  площадку не допускается.
- Стабильные версии публикуются в npm с тегом `latest`, предрелизы — с
  тегом `next`.
- Исторические теги в репозитории не переписываются. Не используйте
  `git push --tags`: часть старых тегов на GitVerse расходится с локальными
  и GitHub. Скрипт пушит только текущую ветку и нужный релизный тег.

## Подготовка окружения

Нужны:

- Node.js >= 22 и `zip`;
- SSH-доступ на запись в оба remote;
- авторизованный npm (`npm whoami` должен работать);
- для публикации релизов:
  - `GITHUB_TOKEN` или `GH_TOKEN` с правом записи в репозиторий;
  - `GITVERSE_TOKEN` (или `GITVERSE_API_KEY`) с правом записи в репозиторий.

Скрипт использует remote `github` для GitHub и fetch-URL remote `origin`
для GitVerse. Имена можно переопределить переменными
`RELEASE_GITHUB_REMOTE` и `RELEASE_GITVERSE_REMOTE`.

## Где хранить токены

Не храните рабочие токены в репозитории. `.env` и `.env.*` есть в
`.gitignore`, но это только страховка от случайного коммита, а не способ
хранения секретов.

Предпочтительный вариант — файл вне репозитория с правами `600`:

```bash
mkdir -p ~/.config/mukha-ssg
cp .env.example ~/.config/mukha-ssg/release.env
chmod 600 ~/.config/mukha-ssg/release.env
# заполнить GITHUB_TOKEN и GITVERSE_TOKEN
```

Файл по этому пути скрипт читает автоматически. Другой путь можно задать
переменной `MUKHA_RELEASE_ENV_FILE`:

```bash
MUKHA_RELEASE_ENV_FILE=/path/to/release.env npm run release:publish
```

Можно также хранить токены в менеджере паролей (`pass`, `op`, keychain) и
передавать их только в окружение одной команды. Переменные окружения,
заданные снаружи, имеют приоритет над значениями из файла.

Для npm отдельный токен в env не нужен: используйте `npm login` (токен
останется в пользовательском `~/.npmrc`). Токены GitHub и GitVerse не
передаются дочерним процессам (`git`, `npm run check`, `zip`); исключение —
`NPM_TOKEN`/`NODE_AUTH_TOKEN` при `npm publish`.

Не вставляйте токены прямо в командную строку: они попадут в историю shell и
могут быть видны в списке процессов. Используйте отдельные токены с
минимальными правами (запись в конкретный репозиторий) и меняйте их при
необходимости.

Перед релизом установите зависимости по lock-файлу:

```bash
npm ci
```

## Ветки

`master` — последний релиз: его тег, версия в `package.json` и документация.
Разработка следующего релиза идёт в ветке `develop` (или в отдельной ветке
релиза). Документация и workflow GitHub Pages отслеживают только `master`,
поэтому изменения из `develop` не публикуются до релиза.

Рабочий цикл:

```bash
# разработка
git switch develop
# ... коммиты, [Unreleased], документация ...

# релиз
git switch master
git merge --ff-only develop
npm run release:prepare -- X.Y.Z
npm run release:verify
npm run release:tag
npm run release:publish

# вернуть релизный коммит в разработку и запушить её
git switch develop
git merge --ff-only master
git push origin develop
```

Не пушьте `master` сразу после `git merge develop`: `release:tag` сам
отправит `master` и тег, чтобы CI документации опубликовал релизную версию.
`release:tag` не пушит `develop`. Если `merge --ff-only develop` не проходит,
сначала влейте `master` в `develop` и разберите расхождение вручную.

Скрипт релиза намеренно требует ветку `master`: слияние веток и запуск
релиза — разные шаги.

## Порядок релиза

Все команды выполняются на чистом дереве в ветке `master`.

```bash
# 1. Переносит [Unreleased] в [X.Y.Z] - дата, меняет версию в package.json
#    и package-lock.json, делает коммит release: X.Y.Z. Ничего не пушит.
npm run release:prepare -- 0.3.0

# 2. Проверяет согласованность версии, CHANGELOG и package-lock, гоняет
#    npm run check, собирает dist и архив, проверяет его целостность.
npm run release:verify

# 3. Повторяет проверки, создаёт annotated-тег vX.Y.Z и пушит master и тег
#    в GitHub и GitVerse.
npm run release:tag

# 4. Публикует версию в npm, создаёт GitHub и GitVerse Releases с одним и
#    тем же архивом, затем скачивает ассеты и сверяет sha256.
npm run release:publish
```

Дополнительно:

- `npm run release:prepare -- 0.3.0 --dry-run` — показать, что изменится;
- `npm run release:publish -- --dry-run` — показать план публикации, ничего
  не отправляя;
- `npm run release:verify-published` — повторно проверить уже опубликованные
  npm-версию, теги и ассеты.

`release:prepare` не запускается, если `[Unreleased]` пуст; `release:verify`
падает, если сборка изменила отслеживаемые файлы (например,
`site/components/search.js`). Такое изменение нужно закоммитить до тега.

Публикация идемпотентна: уже опубликованную npm-версию и уже загруженные
ассеты скрипт пропускает. Это позволяет перезапускать `release:publish` после
сбоя на одной из площадок.

npm может принимать публикацию асинхронно: версия появляется в registry не
сразу. `release:publish` и `release:verify-published` ждут её появления до
15 минут; таймаут можно переопределить переменной `RELEASE_NPM_WAIT_MS`
(в миллисекундах).

## Если релиз получился неудачным

npm-версию нельзя перезаписать. Ошибочную версию помечают deprecated
(`npm deprecate mukha-ssg@X.Y.Z "..."`) и выпускают следующий patch.
Опубликованные теги и ассеты задним числом не переписываются; при
необходимости выпускается новая версия.
