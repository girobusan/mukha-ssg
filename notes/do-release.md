# Как делать релиз

Актуально на 2026-12-28. Релиз выполняется локально; GitHub Actions для
релиза пока не настроены. Канонические правила и команды — в
[`RELEASING.md`](../RELEASING.md), исполняемый код —
[`scripts/release.mjs`](../scripts/release.mjs). Здесь практический порядок
и грабли, выявленные на релизах 0.3.0–0.4.0. Факты, проверенные запуском,
помечены ✅; выводы из кода и непроверенные варианты — ⚠️.

## Перед релизом

- дерево чистое; разработка ведётся в `develop`, но релиз выполняется на
  `master` после `git merge --ff-only develop`;
- зависимости установлены по lock-файлу: `npm ci`;
- `npm whoami` работает;
- есть SSH-доступ на запись в GitHub и GitVerse;
- `GITHUB_TOKEN` и `GITVERSE_TOKEN` лежат в
  `~/.config/mukha-ssg/release.env` с правами `600`. Скрипт читает этот файл
  автоматически; другой путь задаётся `MUKHA_RELEASE_ENV_FILE`. Шаблон —
  [`.env.example`](../.env.example);
- для npm отдельный токен в env-файле не нужен: используется авторизация
  `~/.npmrc` после `npm login`.

Токены не коммитить. `.env` и `.env.*` есть в `.gitignore`, но это только
страховка. Логин на сайте npm не заменяет `npm login`.

### Права токенов

- ✅ GitHub: fine-grained token, Repository access — только
  `girobusan/mukha-ssg`, разрешение **Contents: Read and write**. Токена с
  правом чтения достаточно для `GET /repos`, но создание Release отвечает
  `403 Resource not accessible by personal access token`. Ошибка
  проявляется только на `release:publish` — уже после публикации в npm.
- GitVerse: API-токен с правом записи в репозиторий.
- ✅ npm: аккаунт использует 2FA. `npm publish` требует подтверждения через
  браузер, причём npm должен видеть TTY. В среде без TTY (агент, CI) команда
  падает с `EOTP` и печатает ссылку для подтверждения. Для неинтерактивной
  публикации можно использовать granular-токен с включённым bypass 2FA
  (⚠️ в релизе 0.3.0 этот вариант не проверялся).

### Remote и старые теги

Скрипт использует remote `github` для GitHub и fetch-URL remote `origin`
для GitVerse. Имена переопределяются переменными `RELEASE_GITHUB_REMOTE` и
`RELEASE_GITVERSE_REMOTE`.

Не запускайте `git push --tags`: исторические теги на площадках расходятся.
Например, на GitVerse `v0.2.0` и `v0.1.3b` указывают не на те же коммиты,
что в GitHub/локально. Опубликованные теги не переписывать. Релизный скрипт
пушит только `master` и текущий тег.

## Порядок релиза

`master` — последний релиз, `develop` — работа над следующим. Подробности и
команды слияния — в разделе «Ветки» [RELEASING.md](../RELEASING.md). Перед
релизом влейте `develop` в `master`, а после релиза верните `master` в
`develop`. Сам `scripts/release.mjs` требует ветку `master` и ничего не
мержит.

```bash
npm run release:prepare -- <версия>
npm run release:verify
npm run release:tag
npm run release:publish
```

Что происходит:

1. `release:prepare` переносит `[Unreleased]` в `[X.Y.Z] - YYYY-MM-DD`,
   меняет версию в `package.json` и `package-lock.json` и делает коммит
   `release: X.Y.Z`. Не пушит. Не запускается при пустом `[Unreleased]`, при
   версии не новее последнего тега и при уже существующем теге.
2. `release:verify` проверяет согласованность версии, CHANGELOG и lock-файла,
   запускает `npm run check`, затем `npm run dist`, проверяет архив и его
   имя. Если сборка изменила отслеживаемый файл (например,
   `site/components/search.js`), проверка падает — изменение нужно
   закоммитить и повторить.
3. `release:tag` повторяет проверки, создаёт annotated-тег `vX.Y.Z` и пушит
   `master` и тег в GitHub и GitVerse.
4. `release:publish` собирает один архив, публикует npm-версию, создаёт
   GitHub Release и GitVerse Release с этим же архивом, ждёт появления
   версии в npm и скачивает ассеты для сверки sha256.

Выбор версии — по SemVer. На релизе 0.3.0 после 0.2.0 было 63 коммита и
несовместимые изменения, поэтому вышел minor `0.3.0`, а не patch `0.2.1`.

Дополнительно:

- `npm run release:prepare -- <версия> --dry-run` — показать изменения;
- `npm run release:publish -- --dry-run` — показать план публикации;
- `npm run release:verify-published` — проверить уже опубликованные npm,
  теги и ассеты.

✅ Публикация идемпотентна: существующая npm-версия и уже загруженные ассеты
пропускаются, поэтому `release:publish` можно перезапускать после сбоя.

### Задержка npm

✅ npm теперь обрабатывает публикацию асинхронно: после `+ mukha-ssg@X.Y.Z`
версия может несколько минут отсутствовать в registry. Скрипт ждёт её
появления до 15 минут; таймаут переопределяется `RELEASE_NPM_WAIT_MS`
(миллисекунды). `npm whoami` и `npm publish` могут работать, а
`https://registry.npmjs.org/<пакет>/<версия>` в это время ещё отдавать 404.
Пока идёт `verifying`, npmjs может показывать предыдущий `latest`.

## Если публикация оборвалась

- **npm 401 / EOTP.** Выполнить `npm login` в том же окружении (`HOME`
  должен совпадать), проверить `npm whoami`; либо использовать granular-токен
  с bypass 2FA. После `npm login` файл `~/.npmrc` должен обновиться.
- **npm 404 сразу после публикации.** Это может быть асинхронная обработка,
  а не ошибка публикации; дождаться появления версии или запустить
  `release:verify-published` (он умеет ждать).
- ✅ **`Release failed: fetch failed`.** Сетевой сбой при обращении к API;
  часть шагов могла уже выполниться. Проверить npm и Releases и повторить
  `release:publish`: он идемпотентен и доделает недостающие шаги. На релизе
  0.3.1 так были созданы GitHub/GitVerse Releases после того, как npm-версия
  уже была опубликована.
- **GitHub 403 при создании Release.** Проверить у токена Contents: Read and
  write и доступ именно к `girobusan/mukha-ssg`.
- **GitHub 404 при загрузке ассета.** Загружать нужно через
  `release.upload_url` (домен `uploads.github.com`), а не через
  `api.github.com`. Ошибка была в первой версии скрипта и исправлена
  коммитом `302c56e`.
- ⚠️ **Release создан, ассета нет.** Повторить `release:publish`: он найдёт
  существующий Release и догрузит отсутствующий ассет.
- ⚠️ **GitVerse Release не создан.** Повторить `release:publish` после того, как
  npm-версия доступна; скрипт создаст недостающий Release.
- ✅ **Версия/тег уже опубликованы с ошибкой.** Не перемещать тег и не
  перезаписывать ассеты. npm-версию пометить deprecated и выпустить новый
  patch.

## Как прошёл релиз 0.3.0

- версия 0.3.0, дата 2026-12-24, релизный коммит
  `fbfcb40 release: 0.3.0`, annotated-тег `v0.3.0`;
- npm `latest` = `0.3.0`;
- GitHub Release и GitVerse Release содержат
  `mukha.0.3.0.dist.zip`, sha256
  `89801789958ae4cb515b0d1325a9fbed0e73e380e37c89fb6c3e95c4a9512a10`;
- npm-публикация потребовала интерактивного подтверждения 2FA;
- при первой попытке GitHub Release создался, но загрузка ассета упала с
  404 из-за неверного upload URL; ассет и GitVerse Release были дозавершены
  вручную, затем скрипт исправлен коммитом `302c56e` (upload URL и ожидание
  npm), и `release:verify-published` прошёл.

## Как прошёл релиз 0.3.1

- версия 0.3.1, дата 2026-12-25, релизный коммит
  `c8d2797 release: 0.3.1`, annotated-тег `v0.3.1`;
- npm `latest` = `0.3.1`;
- GitHub Release и GitVerse Release содержат
  `mukha.0.3.1.dist.zip`, sha256
  `df0478d08069103df10e86f9cc4ec97780e9c0ee2ff42ead11a2d12051921334`;
- первая попытка `release:publish` после npm publish упала на сетевом
  `fetch failed` при обращении к GitHub API; Release не был создан, поэтому
  npm-версия уже была опубликована, а GitHub/GitVerse Releases — нет;
  повторный `release:publish` пропустил npm и создал оба Release с ассетами.

## Как прошёл релиз 0.4.0

- версия 0.4.0, дата 2026-12-28, релизный коммит
  `e34b082 release: 0.4.0`, annotated-тег `v0.4.0`;
- npm `latest` = `0.4.0`;
- GitHub Release и GitVerse Release содержат
  `mukha.0.4.0.dist.zip`, sha256
  `5d3d12db74f7dd2364aa02f23388ac0b536fb74f47d65b7e057e73d996cb6f04`;
- npm-публикация снова потребовала web-2FA; после неё первый вызов GitHub API
  упал с `fetch failed` до создания Releases; после появления версии в
  registry повторный `release:publish` создал GitHub/GitVerse Releases;
- после релиза от релизного коммита создана ветка `develop` и запушена в оба
  remote; `master` остался на релизе 0.4.0.

GitHub Actions для релиза всё ещё не настроены. Секрет `GITVERSE_TOKEN` в
репозитории GitHub до появления workflow не используется.
