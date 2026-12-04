# Product goal

The goal of this project, recorded on 2026-12-04 at the owner's request. It is the prompt the owner asked for, kept
word for word in the language it was written in (Japanese).

It cuts every step that waits on the owner (drafts, `checked`, `lastSeen`, the review helper, the owner's rows of the
spec ledger). `CLAUDE.md`, the spec ledger and the code still describe those steps as of this commit; where they and
this goal disagree, this goal is the newer word.

On 2026-12-05 the owner abolished the Prompt and changed one line of the text below: every entry carries "Used for"
in its place (where the thing is usually used and what it does there, 2 to 4 sentences in our own words, about the
length of the old Prompt). `CLAUDE.md` and the code still name the Prompt until that change lands.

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
全部は無理なら偽るな: 全 gate が green の最後の version で止めて、
version 番号、area ごとの entry 数、inventory の残り、何が次を止めているかの証拠を出せ。
```
