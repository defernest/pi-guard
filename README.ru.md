# pi-guard

Строгое расширение для Pi, защищающее от рискованных shell-команд и доступа к чувствительным путям.

## Обзор

`pi-guard` реализует встроенную policy-first модель безопасности без внешних конфигов и без команд настройки.

Основные принципы:
- политика хранится в коде, а не в JSON-конфигах;
- UI остается минимальным;
- `bash` по умолчанию считается подозрительным;
- чувствительные пути защищаются отдельно от проверок shell-команд;
- когда требуется подтверждение пользователя, `pi-guard` может запускать общий notification flow из `agent/extensions/notify.ts` до показа prompt.

## Текущая модель

### Инструменты, работающие с путями
Сейчас расширение проверяет следующие инструменты:
- `read`
- `write`
- `edit`
- `grep`
- `find`
- `ls`

Политика в общих чертах:
- вне `cwd`:
  - `read/grep/find/ls` -> `confirm`
  - `write/edit` -> `block`
- secret-файлы внутри проекта:
  - `read/grep/find/ls` -> `confirm`
  - `write/edit` -> `block`
- `.git/**` -> `block`
- `node_modules/**`:
  - `read/grep/find/ls` -> `allow`
  - `write/edit` -> `block`
  - read-only bash-доступ не блокируется path-слоем, но все еще попадает под обычную bash-policy
  - bash-мутация -> `block`

### Bash
Порядок принятия решения:
1. block на основе путей
2. hard-block правила для команд
3. safe bash allowlist
4. default-confirm fallback

То есть:
- явно запрещенные команды -> `block`
- команды, затрагивающие запрещенные пути -> `block`
- безопасные read-only allowlisted диагностические команды -> `allow`
- любая другая `bash`-команда:
  - с UI -> `confirm`
  - без UI -> `block`

## Структура репозитория

- `index.ts` — точка входа extension
- `src/policy/` — определения политики, allowlists, path rules, маппинг доступа инструментов
- `src/guards/` — path guard и command guard
- `src/matchers/command/` — токенизация команд, сегментация, shell/pipeline-обработка и risk-matchers, используемые policy-слоем
- `src/matchers/path/` — нормализация путей, boundary checks, классификация, извлечение путей из bash
- `src/ui/confirm.ts` — минимальный helper подтверждения на базе `ctx.ui.select(...)`
- `tests/` — unit-тесты для path/bash policy и dangerous command matching
- `docs/security-policy-matrix.md` — целевая матрица политики
- `docs/rule-editing-guide.md` — процесс добавления и редактирования policy-правил

## Скрипты

- `bun test` — запуск тестов
- `bunx tsc -p tsconfig.json --noEmit` — проверка типов

## Процесс сопровождения правил

При изменении policy:
- сначала добавлять или обновлять тесты;
- менять минимально необходимый слой (`src/policy/*`, `src/matchers/*` или `src/guards/*`);
- прогонять полный набор тестов и typecheck;
- обновлять документацию, если меняется пользовательское поведение.

Подробный процесс:
- `docs/rule-editing-guide.md`

## Текущие ограничения

Текущие ограничения:
- boundary checks уже используют realpath-aware нормализацию для существующих путей и существующих parent chain, но bash path extraction все еще остается консервативным;
- извлечение путей из bash уже покрывает распространенные path-bearing flags вроде `-f`, `--file`, `-C` и `--config`, а также shell redirection вроде `>`, `>>`, `<`, `1>`, `2>` и `&>`, и распространенные path-bearing команды вроде `tee`, `install` и `ln`;
- safe allowlist для bash специально остается очень маленьким и ограничен только явно read-only диагностическими командами вроде `pwd`, `git status`, `git diff --stat`, `git diff --name-only`, `git branch`, `git rev-parse --show-toplevel`, `bun --version`, `bun --help`, `bun pm ls`, `bun pm why ...` и `bunx tsc --noEmit`;
- команды запуска project scripts вроде `bun test`, `npm test` и `pnpm test` больше не считаются безопасным allowlist-исключением и теперь идут через обычный confirm/block flow;
- отдельные правила для secret-файлов в домашней директории пока не включены, потому что в этой версии их уже покрывает outside-`cwd` policy.

## Дальнейшие шаги

Ожидаемая будущая работа:
- усиливать bash path extraction только там, где это действительно повышает безопасность
- расширять покрытие realpath/symlink edge cases
- расширять покрытие пограничных случаев без ослабления policy-модели
