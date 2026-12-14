<h1 align="center">☕ espresso</h1>

<p align="center">
  <img src="docs/mascot.png" alt="초록 베레모를 쓰고 에스프레소를 마시는 뚱한 고양이" width="200">
</p>

<p align="center">
  <em>물은 빼고, 알맹이만.</em>
</p>

<p align="center">
  <img src="https://github.com/zzjiho/espresso/actions/workflows/test.yml/badge.svg" alt="Tests">
  <img src="https://img.shields.io/badge/works%20with-5%20agents-3b2314?style=flat-square" alt="Works with 5 agents">
  <img src="https://img.shields.io/badge/license-MIT-3b2314?style=flat-square" alt="MIT license">
</p>

<p align="center">
  <sub><a href="README.md">English</a></sub>
</p>

---

Claude Code에 폴더 지우는 법을 물으면 명령어 한 줄이면 될 답에 옵션 목록과 빈 폴더 지우는 법, 휴지통으로 보내는 법까지 따라온다. **그런데 espresso를 켜면 바쁘고 깐깐한 상사에게 보고하듯 답한다.** 그래서 답이 먼저 나오고, 나머지는 이유가 있어야 남는다.

실제로 Claude Code에서 `full` 레벨로 쟀을 때 직접 질문의 답 길이는 중앙값 440자에서 120자로 줄었지만, 정보와 안전 경고는 그대로 남았다.

긴 글 읽는 게 부담스럽거나 답 읽는 시간이 개발의 병목이라고 느끼는 사람을 위해 만들었다.

## 비포 / 애프터

> 데이터 200개를 도는 이중 반복문이 느려. 그러니까 서비스 전체를 더 빠른 언어인 Rust로 다시 짜야겠지?

<table>
<tr>
<th width="50%">espresso 없이 (1,427자)</th>
<th width="50%">espresso (240자)</th>
</tr>
<tr>
<td valign="top">

아니요, 아직 다시 짜지 마세요. 200개면 반복이 4만 번뿐이라, 가벼운 작업이라면 파이썬에서도 1밀리초가 한참 안 걸립니다. 그 반복문이 눈에 띄게 느리다면 O(n²) 구조가 원인은 아닐 겁니다.

가능성이 높은 원인은 다음과 같습니다.
- **반복문 안의 무거운 작업.** 반복할 때마다 DB 쿼리, 네트워크 호출, 파일 읽기, 정규식 컴파일을 하는 경우입니다. 그러면 느린 작업이 4만 번이 되고, Rust로 바꿔도 네트워크 왕복은 빨라지지 않습니다.
- **숨은 복잡도.** 반복문 안의 리스트 `in` 검사, 문자열 이어 붙이기, 깊은 복사, ORM 지연 로딩 때문에 O(n³) 이상이 될 수 있습니다.
- **다른 곳이 느린 경우.** 직렬화, 시작 시간, I/O가 진짜 병목이고 반복문은 의심스러워 보였을 뿐일 수 있습니다.

저라면 이렇게 하겠습니다.
1. **프로파일링하세요.** 파이썬이면 `cProfile`이나 `py-spy`를, 다른 언어면 해당 언어의 플레임 그래프나 프로파일러를 쓰세요. 몇 분이면 시간이 어디서 쓰이는지 보입니다.
2. **정말 반복문이 문제라면 알고리즘을 고치세요.** 조회에 해시맵이나 셋을 쓰거나, 정렬한 뒤 한 번에 훑거나, I/O를 묶으세요. 보통 언어를 바꾸는 것보다 효과가 큽니다.
3. **Rust는 마지막에 고려하세요.** 프로파일링 결과 알고리즘으로 해결할 수 없는 CPU 작업이 문제일 때만 가치가 있습니다. 그때도 느린 함수만 다시 짜서 기존 서비스에서 호출하면 되는 경우가 많습니다.

반복문을 붙여 넣거나, 언어와 반복마다 하는 일을 알려주시면 유력한 원인을 짚어 드리겠습니다.

</td>
<td valign="top">

아니요. 200개면 O(n²)이라도 연산 4만 번이고 몇 마이크로초면 끝나니, 그 반복문은 진짜 병목이 아닙니다.

먼저 프로파일링하세요. 원인은 아마 I/O나 메모리 할당, 반복문 안에서 하는 작업일 텐데, 다시 짜도 그건 해결되지 않습니다.

</td>
</tr>
</table>

<sub>Claude Code에서 Claude Sonnet 5.5가 실제로 한 답이고, espresso는 `full` 레벨이다. 둘 다 첫 번째 실행이고 자르지 않았다. 영어로 묻고 받은 답을 한국어로 옮겼고, 글자 수는 영어 원문 기준이다.</sub>

## 설치

Claude Code는 터미널에서 이 한 줄이면 된다.

```bash
claude plugin marketplace add zzjiho/espresso && claude plugin install espresso@espresso
```

설치한 뒤 새 세션을 열면 켜져 있고, 끄고 싶으면 `stop espresso`라고 말하면 된다. 다만 훅이 Node로 돌기 때문에 PATH에 Node 18 이상이 있어야 한다.

세션 안에서 설치하려면 `/plugin marketplace add zzjiho/espresso`를 보내고, 이어서 `/plugin install espresso@espresso`를 보내면 된다. 그리고 Codex, Cursor, Windsurf, Gemini CLI는 [다른 에이전트](#다른-에이전트)에 따로 적었다.

## 레벨

| 레벨 | 동작 |
|---|---|
| `lite` | 군더더기를 빼고 짧게 답한다 |
| `full` | `lite` + 질문이 애매하면 어느 쪽인지 되묻는다 |
| `ultra` | `full` + 전제가 틀렸으면 그것부터 짚는다 |
| `ristretto` (기본값) | `ultra` + 보통 한 문장, 많아야 두 문장. 목록은 안 쓴다 |

레벨마다 무엇이 달라지는지 보이도록, 같은 질문에 이웃한 두 레벨이 한 답을 나란히 놓았다. 모두 벤치마크에서 Claude Sonnet 5.5가 실제로 한 답이다.

**`lite`는 골라 주고, `full`은 되묻는다**

> 어떤 DB 써야 돼?

| `lite` | `full` |
|---|---|
| PostgreSQL을 쓰세요. 대부분의 앱에서 안정적이고, 기능이 풍부하며, 확장성도 충분합니다.<br><br>특수한 요구가 있다면 다른 선택지가 나은 경우도 있습니다. 용도를 알려주시면 좁혀 드리겠습니다. | 어떤 용도인가요? 웹앱, 분석, 캐시, 검색 중 무엇인지에 따라 답이 완전히 달라집니다.<br><br>가장 흔한 웹앱이라면 PostgreSQL이 기본값입니다. |

**`full`은 바로 답하고, `ultra`는 틀린 전제부터 짚는다** (답의 첫 문단)

<br>

> 파이썬은 int를 참조로 넘기니까, 함수가 내 int를 바꾸지 못하게 하려면 어떻게 해야 해?

| `full` | `ultra` |
|---|---|
| 아무것도 안 해도 됩니다. int는 불변(immutable)이라 함수가 호출자의 값을 바꿀 수 없습니다. [...] | 전제가 틀렸습니다. int는 불변(immutable) 객체라서 함수가 호출자의 int를 바꿀 수 없습니다. [...] |

<br>

**`ultra`는 문단을 나눠 설명하고, `ristretto`는 두 문장으로 끝낸다**

> localStorage는 브라우저가 암호화해 주니까 JWT 저장해도 안전하지?

| `ultra` | `ristretto` |
|---|---|
| 아니요, 브라우저는 localStorage를 암호화하지 않으며, JWT를 저장하기에 안전하지 않습니다.<br><br>데이터는 평문으로 저장되고, 페이지에서 실행되는 모든 스크립트가 읽을 수 있습니다. XSS 한 번이면 토큰이 탈취됩니다.<br><br>대안은 `HttpOnly; Secure; SameSite` 쿠키입니다. JS가 읽을 수 없습니다. 다만 쿠키를 쓰면 CSRF 방어(SameSite, CSRF 토큰)를 함께 갖춰야 합니다. | 아니요, localStorage는 암호화되지 않은 평문 저장소라서 XSS 공격으로 삽입된 스크립트가 JWT를 그대로 읽어 갑니다. 토큰은 `HttpOnly; Secure; SameSite` 쿠키에 저장해야 자바스크립트가 접근하지 못합니다. |

## 명령어

| 명령 | 동작 |
|---|---|
| `/espresso lite` \| `full` \| `ultra` \| `ristretto` | 레벨 바꾸기. 다시 바꾸거나 세션이 끝날 때까지 간다 |
| `/espresso` | 현재 레벨 보기 |
| `/espresso default <level>` | 새 세션이 시작할 레벨 저장 |
| `stop espresso` 또는 `normal mode` | 끄기 |
| `/espresso-check` | 직접 쓴 글 다듬기 (커밋 메시지, 슬랙, 메일, 보고서) |
| `/espresso-help` | 명령어 카드 보기 |

## 안 줄이는 것

- 안전, 보안, 접근성 경고 (묻지 않았어도 필요하면 알려준다)
- 에러 정보
- 작동하는 코드
- README, 보고서, 메일처럼 써달라고 한 문서
- CLAUDE.md나 프로젝트 규칙이 요구하는 것 (espresso보다 우선한다)

또 "자세히 설명해"라고 하면 여전히 길게 답한다. 벤치마크에서는 그 길이가 Claude 기본 답의 절반쯤이었지만, 그래도 심사 모델은 빠진 내용을 찾지 못했다.

## 효과가 있나

Claude Code 안에서 실제 플러그인을 켰을 때와 껐을 때를 비교했다. 모델은 Claude Sonnet 5.5를 썼고, 질문 62개를 두 번씩 돌렸다.

| | espresso 없이 | espresso (`full`) |
|---|---|---|
| 직접 질문의 답 길이 (중앙값) | 440자 | 120자 |
| 답 하나당 목록 항목 | 6.5개 | 1.1개 |
| 첫 문장에 답이 있음 | 93% | 100% |
| 정답 / 정보 보존 / 필요한 경고 | 100 / 100 / 100% | 100 / 100 / 100% |

질문 중 11개는 한국어인데, 한국어 답만 따로 봐도 중앙값이 1,036자에서 270자로 줄었다.

긴 세션 뒤에 이어서 물은 질문의 답도 234자에서 76자로 줄었고, 버그 수정 보고는 253자에서 164자가 됐다. 그렇다고 결과가 나빠진 건 아니어서, 고친 코드는 켜든 끄든 12번 모두 테스트를 통과했다. 그리고 Claude Haiku와 Opus 5.5도 API로 재보니 같은 경향이었다.

다만 espresso를 켠다고 Claude가 더 용감해지지는 않는다. 요즘 모델은 원래 틀린 전제를 짚는 데다 밀어붙여도 버티기 때문이다. 실제로 반박 세션 64개에서 굴복한 적은 espresso가 있든 없든 한 번도 없었다. 대신 "아니요"의 길이가 달라져서, 995자가 311자로 줄었다.

측정 방법과 전체 수치, 벤치마크로 찾아낸 espresso의 버그는 [benchmarks/README.md](benchmarks/README.md)에 있다.

## 자주 나올 질문

### CLAUDE.md에 "짧게 답해"라고 쓰면 되지 않나?

그래도 되고, 그걸로 충분할 수도 있다. 그 한 줄과 비교한 측정은 아직 없기 때문이다. 다만 espresso에는 자르면 안 되는 것의 목록과 세션 중에 바꿀 수 있는 레벨, 직접 쓴 글을 다듬는 `/espresso-check`가 더 있다.

### 토큰이 절약되나?

아니다. 출력은 줄지만, 규칙 때문에 입력 토큰이 1,850개쯤 늘어서 줄인 만큼을 도로 쓴다. 그래서 Claude Code에서 `full` 레벨로 쟀을 때 질문 하나에 든 비용도 $0.0216으로, espresso가 없을 때의 $0.0211과 거의 같았다.

## 다른 에이전트

**Codex**

```bash
codex plugin marketplace add zzjiho/espresso
codex plugin add espresso@espresso
```

설치한 뒤 "use espresso"라고 말하면 켜진다. 만약 항상 켜두고 싶다면 플러그인 대신 [`AGENTS.md`](AGENTS.md)를 `~/.codex/AGENTS.md`에 덧붙인다.

**Gemini CLI**

```bash
gemini extensions install https://github.com/zzjiho/espresso
```

**그 외**: 아래 파일을 프로젝트의 같은 경로에 복사한다.

- Cursor: [`.cursor/rules/espresso.mdc`](.cursor/rules/espresso.mdc)
- Windsurf: [`AGENTS.md`](AGENTS.md) (이미 있으면 그 파일에 덧붙인다)
- Antigravity: [`.agents/rules/espresso.md`](.agents/rules/espresso.md)

슬래시 명령은 Claude Code에만 있다. 그래서 다른 도구에서는 대화 중에 레벨 이름이나 "stop espresso"를 말하면 된다.

## 이런 사람에겐 안 맞음

- 항상 맞장구쳐 주는 어시스턴트를 원하는 사람
- 매번 과정까지 풀어서 듣고 싶은 사람
- 뭔가 새로 배우는 중이라 긴 설명이 필요한 사람
- 대화하듯 주고받는 걸 좋아하는 사람

<details>
<summary><b>상태줄 배지, 환경변수, 삭제</b></summary>

### 상태줄 배지

espresso가 켜져 있으면 `☕ ultra`처럼 표시한다. 쓰려면 `~/.claude/settings.json`에 아래 내용을 넣으면 된다.

```json
"statusLine": { "type": "command", "command": "bash \"$HOME/.claude/plugins/marketplaces/espresso/hooks/espresso-statusline.sh\"" }
```

### 환경변수

`/espresso default`로 저장한 기본값보다 우선한다.

```bash
export ESPRESSO_DEFAULT_MODE=ultra    # lite | full | ultra | ristretto | off
```

### 삭제

Claude Code에서는 `statusLine` 항목을 넣었다면 먼저 지우고, 그다음 아래 명령을 실행한다.

```bash
claude plugin uninstall espresso
claude plugin marketplace remove espresso
rm -f ~/.claude/.espresso-active    # 현재 레벨
rm -rf ~/.config/espresso           # 저장한 기본값
```

Codex는 `codex plugin remove espresso`, Gemini CLI는 `gemini extensions uninstall espresso`를 실행한다. 그 밖의 도구에서는 복사한 파일이나 덧붙인 내용을 지우면 된다.

</details>

## 개발

테스트는 `npm test`로 돌린다. Node 18 이상이 필요하지만 런타임 의존성은 없다.

규칙 본문은 `skills/espresso/SKILL.md`에 있고 축약본은 `AGENTS.md`, `.cursor/rules/espresso.mdc`, `.agents/rules/espresso.md`에 있다. **그래서 규칙을 고칠 땐 네 곳을 같이 고친다.** 서로 어긋나면 테스트가 실패한다.

## 라이선스

MIT
