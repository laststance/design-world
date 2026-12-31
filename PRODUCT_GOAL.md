# Product goal

## The purpose

**Design World is where you find the name of a design or a UI part that you have seen and cannot name.**

People meet these things every day, on websites and in apps, whether they build software or not: the picture that
moves more slowly than the page, the big first screen of a landing page, the three lines that open a menu, the box
that is half a list and half a text field, the empty bands to the left and right of a page, the control that slides
across and takes a colour when it is switched on, the row where one of a few choices is picked, the thing that spins
while something loads, the grey shapes that stand where the content will be, the row of boxes for the digits of a
one-time code, the search box that suggests while one types. Now that an AI builds what a person can name, the name is
the part that is missing: someone who wants "that thing" cannot ask for it, and no page says what it is called.

This site is that page. A person describes the thing in their own words, or sees it running, and learns its name.

### Decide by it

The purpose is the principle of every judgement, the owner's and every agent's. Before a feature, an issue, a rule, a
check or a review finding is taken on, ask: **what does this do for a person who is looking for a name?** It may help
them find the name from everyday words, in English or in Japanese; know the thing by sight; trust that the name is the
real one; or hand the name to a coding agent. Work that does one of these is done well. Work that does none of them is
not needed here, however good a practice it is elsewhere, and it is declined with the purpose as the reason.

The owner's own example (2026-12-11): this is no public-service site, so ARIA attributes and accessibility conformance
for their own sake are not needed.

What the agents take from it:

- Needed: a search that finds an entry from a description in everyday words; every name a thing goes by, its Japanese
  names among them; a specimen that looks and acts like the thing, so that a person knows it at a glance; pages that
  are quick and clear on a phone and on a laptop; a copy of each page that an agent can read.
- A name is never invented: the purpose is the real name, so an entry's name is a word that a source holds.
- What a visitor with a mouse, a finger or a keyboard sees and feels counts. What only a screen reader or an audit
  tool would notice does not.

### After version 1

Version 1 is the pass for quality. From version 2 the site also lets a person find a thing by seeing it: many running
UIs shown at once, in random order, so that scrolling ends in "that is the one".

## The owner's words of 2026-12-11

The owner's words, as spoken on 2026-12-11, in Japanese. The section above is written from them. Two words that the
dictation misheard are set right: `README` and `AGENTS.md`.

```text
なんでこれを原則として、なんて言うかな。もちろん README も AGENTS.md も書いてほしいし、だけど、何かを判断するときの原則としてこの目的のために、これは必要なのかとか、こうした方がいいんじゃないかって考えてほしい。

ものすごく明確なコンセプトがあるの、このプロジェクトは。

いろんなウェブサイト、モバイルアプリあって、いろんなUIがあるよね。 ParallaxとかHero sectionとか、ハンバーガーメニューとか、コンボボックスもselectなのかtextboxなのかわかんなかったりするし、あとページ開いた時の左右の何にもないところ Marginがあるとこはなんて言うのとか、あとオンオフを切り替える、押すと色がついて、オフにするとヒューって横に動いて色が消えるやつとか、何個かの中からポチッと選べるやつとか、ロード中にくるくるするやつとか灰色で図形だけのコンテンツがロードされるまで表示されるとか、あとはPassword Managerアプリ、Authenticatorアプリで数字を入力する独特の入力ボックスとかさ、いろんなデザインだったりUI partsだったりを日頃から見るじゃない？開発者もそうでない人も。

今AIでいろいろ作れるからさ。ってなった時に、ああいうの作りたいなと思っても、名前がわからないわけよ。載ってないからね。いちいちこれがリアルタイムのSearch Box Suggestですとか、使うもの、見るものの名前が載ってないから、Webコンテンツに。

じゃあそれをここに来れば探せる？日頃見てるあれ作りたいんだけど、なんて言うんだろうなっていうのをの名前を探せるっていう明確なコンセプトが思ってるのよ、このProductは。

そう、それを忘れないで。

だから今V1やってもらって、品質を上げてもらっているんだけども、V2からはもう探してるのはどんなUIババッとランダムに出しちゃって、スクロールしてけば、あ、これだって見つかるみたいな仕組みを導入したいし、判断が必要になった時、あ、このProductはデザインや UI parts、Typography、LayoutなんかのWeb designに関する何かの名前を知ることができるサイトっていうことを原則として、じゃあAccessibilityってaria tagとかっていらないよね、別に行政福祉のサイトじゃないからとか、そういう判断ができるわけじゃん。結構今重要なことを言ったから、ちょっとまとめきれてなくて申し訳ないんだけども、うまく意図を汲み取ってまとめて、文章に永続化して、それを常に作業中、そのAgentがその目標に作業してるんだなってことを認識できる仕組みを作ってほしい。
```

## The goal of 2026-12-04

The goal of this project, recorded on 2026-12-04 at the owner's request. It is the prompt the owner asked for, kept
word for word in the language it was written in (Japanese).

It cuts every step that waits on the owner (drafts, `checked`, `lastSeen`, the review helper, the owner's rows of the
spec ledger). `CLAUDE.md`, the spec ledger and the code still describe those steps as of this commit; where they and
this goal disagree, this goal is the newer word.

Amended on 2026-12-08 at the owner's request: a version ships only when no GitHub issue is open (the last line of "Proof").

Amended on 2026-12-11 at the owner's request: the purpose (above) is the principle of every judgement, the owner's
and every agent's. A check that serves the purpose is never weakened, silenced or skipped (fallow at its defaults, no
baseline, no suppression, no skipped test). A check that does not serve the purpose is removed whole, in a pull
request whose issue names the purpose as the reason. The prompt's own line stays as it is: "残す check は弱めない", a
check that stays is never weakened.

Amended on 2026-12-15 at the owner's request:
"VercelのCDN料金が40ドルを超えたので、Productionレビューは中止し、ローカルホストでのデザインレビューに着替えてください。"
Every review reads a local build of the commit, never the deployed site, which bills each request. The Proof's "本番の
sitemap の全 URL が 200" is checked by Page QA on a local build of the commit production serves, every address of its
sitemap, at no request to the host (`PR_CYCLE.md`). The prompt's own lines stay as they are.

Amended on 2026-12-31 at the owner's request, after a bill from Vercel five times the usual one: nothing asks the
deployed site for anything in order to check it, and every design review runs on a local build. The check that asked the
host after each deploy is gone.

```text
design-world を「よく見るアレの名前が全部わかる辞典」として v99 まで作り切って、毎 version 本番に出せ。
次の一切れではない。

元: ~/.gstack/projects/design-world/ryotamurakami-unknown-design-20261129-085426.md
（page-type table、Atlas の 12 area）。
この文書の owner 待ちは全部切る: draft、checked、lastSeen、review helper、ledger の owner 行、質問、承認。
書いたものは全部その場で公開する。area は足してよい。

■ 載せるもの 1: NameThatUI にあるもの全部
https://namethatui.com/llms.txt の 115 名（Web elements 66、macOS elements 35、Visual styles 14）。
1 つ残らず entry にする。文は写さない。自分の定義と自分の見本で書く。

■ 載せるもの 2: 自分の素材（中身を読んで入れる。file そのものは repo に入れない）
- 見つけた design: ~/Pictures/Web UI
  （今 109 files、30 folders: Form 13、Cookie_Banner 9、Layout 8、Auth 6、Terminal_UI 5、Landing 5 ほか）
  → 各 capture を、その category の entry の variant として自作の動く見本にする。
- 試した案（session ごとに Patterns の entry 1 つ、案は variant）:
  ~/.config/Product Inspiration/CoreLive/2026-11-18-desktop-settings
  ~/.config/Product Inspiration/desktop-walkthrough/2026-11-19-hud-controls
  ~/.config/Product Inspiration/desktop-walkthrough/2026-11-20-reading-feedback
  ~/.config/Product Inspiration/desktop-walkthrough/2026-12-01-hud-right-end
  ~/laststance/corelive/_trials（_archived/2026-07-14-completed-filters も）
  ~/laststance/skills-desktop/_trials（_archived/background-image-20260907 も）
  ~/laststance/Engage/_trials/routine-auto-add
  ~/repository/vigil/_trials
- https://github.com/laststance/mui-storybook の中身:
  layout 30（LayoutComplete/layouts）、design token 8、page 例 4、文書 10。MUI 部品の Storybook は入れない。
- Systems 8: Material Design、Liquid Glass、Apple HIG、Primer、Astryx（meta/astryx）、
  Atlassian Design System、Airbnb の design system、Bootstrap。
- Galleries 12（link と自分の言葉だけ）: mui-storybook、Mobbin、Web Motion Catalog、Dribbble、
  Layers、v0 templates、The Component Gallery、Refero、Godly、Land-book、Page Flows、21st.dev。
- Picks 10: onboarding flows、motion that explains where a thing went、dashboards with calm density、
  pricing pages、command palettes、dark themes that keep their hierarchy、bento layouts on a phone、
  empty states with something to do、settings screens、data tables。
- Exhibitions 3: Liquid Glass taken apart layer by layer、Easing drawn: twelve curves you can feel、
  Five ways to wait。

■ 載せるもの 3: それでも足りない全部（inventory）
repo に inventory を 1 つ置く。世の中の名前を集めて、よく見る順に並べる:
Web design の技法、UI の部品、pattern、配色、device 別の最適化（phone、tablet、desktop、touch、pointer）、
操作の瞬間（hover、focus、press、long press、drag、drop、paste、scroll、resize、select）、
layout、typography、CSS effect、animation、page の種類、UX の法則、accessibility。
集める先: 上の 1 と 2、The Component Gallery（60 components）、vocab.design、WAI-ARIA APG、MDN、
Material 3、Apple HIG、Primer、Atlassian、Bootstrap、12 の gallery。
次は v1 に必ず入れる。絵ではなく、本当に操作できる見本にする:
whiteboard（infinite canvas）、node editor（node を置いて線で結ぶ）、Kanban board、spreadsheet、
data table、data grid、file upload（drop と paste）、image crop、
advanced search filter（X の Advanced Search 級: 全部含む、どれか含む、含まない、phrase、from、to、日付、数）。

■ 参考にするもの（見るだけ。写さない）
- 見た目は openai.com、構造は nextra.site。archive:
  /Users/ryotamurakami/laststance/design-world/reference/
  （openai.com/、developers.openai.com/、nextra.site/、TAXONOMY.md）
- Mockup 16 枚:
  ~/.gstack/projects/design-world/designs/site-plan-20261129/pages/
  {home,atlas,term,decisions,decision,systems,system,galleries,pick,exhibitions,exhibition,
   agents,about,licence,search,notfound}.html と site.css、site.js
- 追加の絵: ~/.gstack/projects/design-world/designs/
  {atlas-twelve-areas-20261130,variants-index-20261130,entry-first-screen-20261130,search-miss-20261130}/
- 名前の出どころ: https://namethatui.com/、https://vocab.design/llms.txt、https://component.gallery/

Baseline（main 35b1790）: 本番で見える page は 2（Home、/licence）。
entry 2、variant 4、12 area のうち 1、全部 draft。inventory なし。

■ Target
- v1: entry 400 以上。NameThatUI の 115 名が 100%。載せるもの 2 の全 file と全 session に行き先がある
  （variant、check の文、または「載せない」とその理由。数は hash で数える）。
  上の 9 つの操作できる見本が全部動く。page-type table の全 page type が live。owner 用の仕組みは 0。
- v2 から v99: 毎 version、inventory の上から entry を 30 以上足して deploy する。減らさない。
- v99: entry 3,000 以上。inventory に行き先のない行が 0。

■ 全 entry が持つもの
名前、別名、あいまいな説明（英語と日本語）、1 文の定義、Used for（よく使われる場面とそこでの役目を、自分の言葉で 2〜4 文）、check 3 つ、link check が通る source 2 つ以上、
その page で動く見本 1 つ以上。見本は mouse、keyboard、touch で操作できる。
その部品にある状態（hover、focus、press、disabled、loading、empty、error、drag 中、drop 先、paste 後）を
全部見せて、状態の名前も書く。390、768、1280 px で崩れない。device で形が変わるものは device ごとの variant。

■ 絶対に破らない
- 名前と定義を作らない。全 entry の名前は source に実在する語。source は CI の link check が通る。
- 他人のものを載せない: 見本は全部自作。実在の製品名、文、画像、個人情報なし。
  ~/Pictures/Web UI、_trials、Product Inspiration の file と reference/、.gstack/ は
  repo、pull request、build に入れない。licence は変えない。
- 残す check は弱めない: fallow は default、suppression なし、skip なし。
  全 page で axe 違反 0、keyboard で全操作、reduced motion を守る。
- 速さを落とさない: 各 page は自分の見本の code だけを読む。
- 金を使わない: 新しい購入、有料 plan なし。

■ 作り方
/frontend-design で作って v1 を deploy。
毎 version: entry を足す → /design-review、/visual-lint、web-designer agent、/make-interfaces-feel-better を
1 周回して直す → deploy → tag。10 version ごとに /impeccable で全体を仕上げる。
途中で聞くな、止まるな。

■ Proof（毎 version）
- 数は catalog と inventory を数える test が出す。
- Playwright が操作できる見本を実際に操作して確かめる（drag、keyboard、paste、touch）。
- 名前を知らない人が引ける: entry の文を写していない「アレ」の説明を live entry 3 件につき 1 問以上
  （英語と日本語が半分ずつ）。Search の上位 3 件に正解が入る率 95% 以上。結果は repo に置く。
- 本番の sitemap の全 URL が 200。pnpm verify が exit 0。main の全 workflow が green。
- CHANGELOG に version ごとの entry 数、足した名前、4 つの review の指摘数がある。
- tag の時点で GitHub の open issue が 0。issue は直して pull request の Closes で閉じる。
  人、owner の判断、金が要って直せないものだけ、理由と証拠を issue に書いて閉じる。
全部は無理なら偽るな: 全 gate が green の最後の version で止めて、
version 番号、area ごとの entry 数、inventory の残り、何が次を止めているかの証拠を出せ。
```
