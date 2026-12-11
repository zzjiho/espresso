<h1 align="center">☕ espresso</h1>

<p align="center">
  <img src="docs/mascot.png" alt="초록 베레모를 쓰고 에스프레소를 마시는 뚱한 고양이" width="320">
</p>

<p align="center">
  <em>물은 빼고, 알맹이만.</em>
</p>

<p align="center">
  <img src="https://github.com/zzjiho/espresso/actions/workflows/test.yml/badge.svg" alt="Tests">
  <img src="https://img.shields.io/badge/works%20with-5%20agents-3b2314?style=flat-square" alt="Works with 5 agents">
  <img src="https://img.shields.io/badge/deps-0-3b2314?style=flat-square" alt="Zero dependencies">
  <img src="https://img.shields.io/badge/node-%E2%89%A518-3b2314?style=flat-square" alt="Node 18+">
  <img src="https://img.shields.io/badge/license-MIT-3b2314?style=flat-square" alt="MIT license">
</p>

<p align="center">
  <sub><a href="README.md">English</a></sub>
</p>

---

LLM 답변엔 물이 많다. 더 나쁜 건 뭐든 맞장구친다는 거다. 아무 말도 안 하는 서론, 방금 읽은 걸 다시 요약하는 마무리, 틀린 전제에 붙는 살가운 동의. **espresso는 매 답변을 바쁘고 깐깐한 상사에게 하는 보고로 만든다** — 첫 문장이 답이고, 나머지는 있을 이유를 증명해야 남고, 틀린 전제는 공손히 답해주는 대신 지적당한다.

긴 글 읽는 게 부담스러운 사람을 위해 만들었다.

## 비포 / 애프터

> 투두 앱에 마이크로서비스 써야 할까?

**espresso 없이:**

> 좋은 질문이에요! 새 프로젝트를 시작할 때 정말 흔히 고민하게 되는 부분이죠.
> 여기엔 따져봐야 할 요소가 많으니, 주요 고려사항을 하나씩 짚어드릴게요.
> 마이크로서비스는 독립적인 확장과 배포 같은 장점이 있지만, 운영 복잡도도
> 늘어나는데... *(여덟 문장 더)* ...그래서 결국은 상황에 따라 다릅니다.
> 도움이 되셨길 바라요! 더 깊게 보고 싶은 부분 있으면 말씀해 주세요.

**espresso `ultra`:**

> 질문이 틀렸어. 마이크로서비스는 조직 문제를 푸는 거지 코드 문제가 아님. 한
> 팀이면 그 문제가 없어. 단일 서비스. 두 팀이 배포로 서로 막힐 때 다시 봐.

(기본값인 `full`은 짧게는 하되 지적은 안 한다 — 아래 레벨 표 참고.)

## 어떻게 동작하나

espresso는 매 턴 어시스턴트가 읽는 지시문 묶음이다. 레벨 4단계, 점점 세짐:

| 레벨 | 동작 |
|---|---|
| `lite` | 군더더기 제거, 짧게. 태도 중립. 반박 안 함. |
| `full` | lite + 질문이 애매하면 둘 다 답하지 말고 *어느 쪽인지* 되물음. **기본값.** |
| `ultra` | full + 전제가 실제로 틀렸을 때만 답하기 전에 지적. 맞는 전제는 고치지 않고 그냥 답함. 마음에 없는 동의는 안 함. |
| `ristretto` | ultra의 증류판: 보통 한 문장, 많아야 두 문장. 불릿·표 금지. |

같은 질문, 네 레벨:

- **lite** — "아니. 이 규모면 단일 서비스로 충분. 특정 부분만 따로 확장하거나 배포해야 할 때 쪼개."
- **full** — "이 규모면 아니야. 배포 얘기야, 코드 구조 얘기야? 답이 달라."
- **ultra** — "질문이 틀렸어. 마이크로서비스는 조직 문제를 푸는 거지 코드 문제가 아님. 한 팀이면 그 문제가 없어. 단일 서비스. 두 팀이 배포로 서로 막힐 때 다시 봐."
- **ristretto** — "아니 — 그건 너한테 없는 조직 문제를 푸는 거야. 단일 서비스로 가고, 두 팀이 배포로 막히면 그때 쪼개."

Claude Code에선 레벨이 **세션 내내 유지**된다 — 한 번 정하면 바꾸거나 세션이 끝날 때까지 그대로.

## 안 줄이는 것

espresso가 손대지 않는 것:

- **네가 길게 해달라고 한 것** — "자세히 설명해"가 이긴다.
- **산출물** — 써달라고 한 README·리포트·메일, 또는 자세히 해달라고 한 분석·리뷰는 결과물이지 답변이 아니다. 주변 대화만 줄인다.
- **코드** — 코드 주변 설명은 줄여도 구현은 안 건드린다.
- **안전·보안·접근성·에러 정보.**
- **네 상시 지시** — CLAUDE.md나 프로젝트 규칙이 단계별 설명을 요구하면 espresso보다 우선한다.

## 효과가 있나

Claude Code 안에서 쟀다 — 실제 플러그인을 켠 것과 끈 것, Claude Sonnet 5.5, 질문 62개 × 2회:

| | espresso 없이 | espresso (`full`) |
|---|---|---|
| 직접 질문에 대한 답 길이 (중앙값) | 440자 | 120자 |
| 첫 문장에 답이 있음 | 93% | 100% |
| 답 하나당 목록 항목 | 6.5개 | 1.1개 |
| 정답 키 · 정보 보존 · 필요한 경고 | 100% · 100% · 100% | 100% · 100% · 100% |

긴 세션 뒤에도(에이전트가 코드 60KB를 읽은 다음의 후속 답 234 → 76자), 버그 수정 보고에서도(253 → 164자, 둘 다 12/12 수정), API로 직접 부른 Claude Haiku·Sonnet·Opus 5.5에서도 결과는 같다.

요즘 Claude 모델에선 못 바꾸는 것도 있다. 틀린 전제는 원래 지적하고, 밀어붙여도 원래 버틴다 — espresso가 있든 없든 반박 세션 96개에서 굴복은 0번이었다. 여기서 espresso가 하는 일은 995자짜리 "아니요"를 311자로 줄이는 것뿐이다.

측정 방법과 전체 수치, 벤치마크로 고친 것은 [benchmarks/README.md](benchmarks/README.md)에 있다.

## 설치

### Claude Code

```
/plugin marketplace add zzjiho/espresso
```

```
/plugin install espresso@espresso
```

(두 명령은 프롬프트를 나눠서 하나씩 보낸다.) 새 세션을 연다. `/espresso`는 현재 레벨을 보여주고, `/espresso ultra`는 전환한다. 끌 땐 `stop espresso` 또는 `normal mode`라고 말한다.

재시작 후에도 남는 기본값 저장:

```
/espresso default ultra    # 새 세션이 ultra로 시작
```

세션 단위로는 환경변수 (저장된 기본값보다 우선):

```bash
export ESPRESSO_DEFAULT_MODE=ultra    # lite | full | ultra | ristretto | off
```

상태줄 배지 (선택) — espresso가 켜져 있으면 `☕ ultra`를 표시한다. `~/.claude/settings.json`에 설치된 플러그인의 `hooks/espresso-statusline.sh`를 등록한다:

```json
"statusLine": { "type": "command", "command": "bash \"$HOME/.claude/plugins/cache/espresso/espresso/<ver>/hooks/espresso-statusline.sh\"" }
```

### Codex

```bash
codex plugin marketplace add zzjiho/espresso
codex plugin add espresso@espresso
```

`skills/`에서 규칙을 읽는다. (라이프사이클 훅 없음 — 레벨은 대화로 전환.)

### Cursor / Windsurf / 기타 규칙 파일 에이전트

`.cursor/rules/espresso.mdc`를 프로젝트에 복사한다(Cursor). 다른 규칙 파일 에이전트는 `.agents/rules/espresso.md`.

### Gemini CLI

```bash
gemini extensions install https://github.com/zzjiho/espresso
```

확장이 repo 루트의 `AGENTS.md`를 읽는다.

> **슬래시 명령(`/espresso ...`)은 Claude Code 전용이다.** 다른 도구에서는 레벨 이름 — "lite", "full", "ultra" — 이나 "stop espresso"를 대화 중에 말해서 바꾼다.

### 삭제

| 도구 | 명령 |
|---|---|
| Claude Code | `/plugin remove espresso` |
| Codex | `codex plugin remove espresso` |
| Gemini CLI | `gemini extensions uninstall espresso` |
| Cursor / Windsurf / 룰 파일 도구 | 복사한 룰 파일 삭제 |

espresso는 플러그인 폴더 밖에 상태 두 개를 남긴다 — 깨끗이 지우려면 같이 삭제한다:

```bash
rm -f ~/.claude/.espresso-active    # 현재 세션의 활성 레벨
rm -rf ~/.config/espresso           # /espresso default가 저장한 기본값
```

상태줄 배지를 등록했다면 `~/.claude/settings.json`의 `statusLine` 항목도 지운다.

## 명령어

| 명령 | 동작 |
|---|---|
| `/espresso lite` \| `full` \| `ultra` \| `ristretto` | 레벨 전환 |
| `/espresso` | 현재 레벨 보기 |
| `/espresso default <level>` | 재시작 후에도 남는 기본값 저장 |
| `stop espresso` / `normal mode` | 끄기 |
| `/espresso-check` | **네 글** 첨삭 — 커밋 메시지, 슬랙, 메일, 보고서 |
| `/espresso-help` | 명령어 카드 |

`/espresso-check`는 *네가* 붙여넣은 글을 고친다. AI 답변 자가진단이 아니다 — 초안을 넣으면 군더더기를 잘라 돌려주고 무엇을 뺐는지 알려준다.

## 이런 사람에겐 안 맞음

- 항상 맞장구쳐 주는 어시스턴트를 원하는 사람.
- 결론만 말고 과정까지 듣고 싶은 사람.
- 뭔가 새로 배우는 중이라 긴 설명이 필요한 사람.
- 대화하듯 주고받는 걸 좋아하는 사람.

espresso는 취향을 탄다. 모두를 만족시키면 아무 색도 안 남는다. 짧은 답이 싫으면 `stop espresso`라고 말한다.

## 개발

```bash
npm test
```

런타임 의존성 없음. 테스트는 Node 내장 `node:test` 러너를 쓴다 (Node 18+).

벤치마크는 `benchmarks/`에 있고 `package.json`을 따로 쓴다. Claude API를 호출하므로 `ANTHROPIC_API_KEY`가 필요하다. 자세한 건 [benchmarks/README.md](benchmarks/README.md).

규칙 본문은 `skills/espresso/SKILL.md`에 있다. 배포 파일 3개가 그 본문의 축약본을 들고 있다 — `AGENTS.md`, `.cursor/rules/espresso.mdc`, `.agents/rules/espresso.md`. 도구마다 형식이 달라 심볼릭 링크로 못 묶는다. **규칙을 고칠 땐 네 곳을 같이 고친다.** 테스트가 이 사본들을 비교해서 어긋나면 실패한다.

## 라이선스

MIT
