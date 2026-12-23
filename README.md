# Plugin Soko-kun (配信プラグイン倉庫くん)

[![Plugin Soko-kun MCP connector](https://glama.ai/mcp/connectors/io.github.AllegroMoltoV/plugin-soko-kun/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.AllegroMoltoV/plugin-soko-kun)
[![a11v lab](https://a11v.dev/badge.svg)](https://a11v.dev/soko-kun)

[English](#english) | [日本語](#日本語)

## English

Plugin Soko-kun is an independent, open registry of third-party plugins for OBS Studio. It is designed MCP-first, so AI coding agents such as Claude Code and Codex can search for plugins and register GitHub repositories directly. A read-only web catalog is also provided at https://soko-kun.a11v.dev.

This project is an unofficial service that is not affiliated with the OBS Project or OBS Forums.

### Build and publish an OBS plugin with AI

If you build an OBS Studio plugin with Claude Code, install the skill that guides you from planning to listing on this registry:

```sh
claude plugin marketplace add AllegroMoltoV/plugin-soko-kun
claude plugin install soko-kun-plugin-dev@plugin-soko-kun
```

The OBS Forums [resource policy](https://obsproject.com/forum/threads/forum-resource-and-ip-policy.195980/) (updated July 29, 2026) does not accept resources written entirely or largely with AI coding tools. Plugin Soko-kun lists plugins under the same conditions whether or not AI was used. When a plugin is listed, anyone can download its files from GitHub for free, and anyone can use and redistribute its code commercially under the conditions of its license.

Video: [Build & publish an OBS Studio plugin with AI](https://youtu.be/fHonQmddp7A) / Article: [Build & Publish OBS Plugins with AI — Plugin Soko-kun](https://allegromoltov.medium.com/build-publish-obs-plugins-with-ai-plugin-soko-kun-ede9c92b7589)

### Background

OBS Studio plugins are spread across GitHub repositories and forum threads, and it is hard for users and AI agents to find them and to tell whether a download is the file the author published. Plugin Soko-kun lists plugins that their authors register from GitHub and links to the files the authors published on GitHub Releases. Before a version is listed, the service checks that the release is immutable, that every file has a build provenance attestation from the repository's own release workflow, and that no file is a known malware sample in MalwareBazaar. It also checks the change from the listed version and reviews the repository's development practices against published [review criteria](docs/design/review-criteria.md) (in Japanese). Passing the checks does not guarantee that a plugin is safe.

### Usage

Connect an MCP client to `https://soko-kun.a11v.dev/mcp`.

```sh
# Claude Code
claude mcp add --transport http plugin-soko-kun https://soko-kun.a11v.dev/mcp

# Codex
codex mcp add plugin-soko-kun --url https://soko-kun.a11v.dev/mcp
```

If you registered the old URL `https://soko-kun.allegromoltov.jp/mcp`, remove it with `claude mcp remove <name>` or `codex mcp remove <name>`, then add the new URL. With the old URL, signing in fails.

Searching and viewing details work without signing in. To register a repository you administer, sign in with GitHub first: run `/mcp` in Claude Code, or `codex mcp login plugin-soko-kun` in Codex. Then ask, for example, "Register the OBS plugin in this GitHub repository". New releases are picked up automatically. Authors can ask, for example, "Check whether my plugin meets the listing conditions" before a release, and "Is the new release of my plugin listed?" after it.

The listing conditions, the security policy, and how to report a problem are on the website: [About](https://soko-kun.a11v.dev/about?lang=en), [Listing policy](https://soko-kun.a11v.dev/policy?lang=en), [Submit a plugin](https://soko-kun.a11v.dev/submit?lang=en), [Security and disclaimer](https://soko-kun.a11v.dev/security?lang=en), [Report](https://soko-kun.a11v.dev/report?lang=en).

To report a vulnerability in this service, use [private vulnerability reporting](https://github.com/AllegroMoltoV/plugin-soko-kun/security/advisories/new).

### Claude Code skill for plugin authors

This repository is also a Claude Code plugin marketplace. Its plugin `soko-kun-plugin-dev` contains the skill `streaming-plugin-dev`, which describes the process of developing and publishing an OBS Studio plugin: planning, scaffolding from obs-plugintemplate, verification in OBS and in CI, releases with build provenance attestations and immutable releases, and listing on this service. Install it from your shell:

```sh
claude plugin marketplace add AllegroMoltoV/plugin-soko-kun
claude plugin install soko-kun-plugin-dev@plugin-soko-kun
```

In a Claude Code session, run `/plugin marketplace add AllegroMoltoV/plugin-soko-kun` and then `/plugin install soko-kun-plugin-dev@plugin-soko-kun`. Claude Code uses the skill when you ask it to build or publish an OBS plugin, and you can also run it as `/soko-kun-plugin-dev:streaming-plugin-dev`. The skill is in [plugins/soko-kun-plugin-dev/](plugins/soko-kun-plugin-dev/).

### Contents

See [how weekly rankings are calculated and filtered](docs/design/architecture.md#ダウンロード統計の分担) (in Japanese).

| Path | Description |
| --- | --- |
| `src/` | Worker source code (MCP, OAuth, web catalog, scheduled jobs) |
| `migrations/` | D1 schema migrations |
| `scripts/` | Admin commands |
| `test/` | Tests |
| `.github/` | CI, CodeQL, deploy, and attestation verification workflows, Dependabot, funding, and the security policy |
| `wrangler.jsonc` | Cloudflare Workers configuration |
| `server.json` | Entry for the official MCP Registry |
| `glama.json` | Maintainer of the Glama server listing |
| `docs/` | Design documents, glossary, and decision records (in Japanese) |
| `.claude-plugin/` | Claude Code plugin marketplace definition |
| `plugins/` | Claude Code plugin with the skill for plugin authors |
| `LICENSE` | MIT License |

For local development, see [docs/operations/local-development.md](docs/operations/local-development.md) (in Japanese).

### AI disclosure

This service and the skill for plugin authors were developed almost entirely with Anthropic Claude Code. OpenAI Codex was used to verify that the service works from Codex. The skill is based on the author's records of building OBS Studio plugins. The author decides the requirements and design policies and reviews the web pages and documents. Merges, deployments, and releases go through an independent review by a separate Claude Code agent.

### Acknowledgements

Thanks to Kaito Udagawa (umireon), whose public writings on OBS plugin development are the starting point of our review criteria. See [Sources of the criteria](docs/design/review-criteria.md#基準の出典).

## 日本語

配信プラグイン倉庫くんは、OBS Studio 向けのサードパーティ製プラグインを検索・登録できる、独立したオープンなレジストリです。MCP を主な操作手段とし、Claude Code や Codex などの AI エージェントからプラグインを探したり、GitHub リポジトリを登録したりできます。閲覧専用の Web カタログを https://soko-kun.a11v.dev で提供しています。

本プロジェクトは OBS Project および OBS Forums と無関係の非公式サービスです。

### AI で OBS のプラグインを作って公開する

Claude Code で OBS Studio のプラグインを作るときは、企画から倉庫くんへの掲載までを案内するスキルを入れてください。

```sh
claude plugin marketplace add AllegroMoltoV/plugin-soko-kun
claude plugin install soko-kun-plugin-dev@plugin-soko-kun
```

OBS Forums の[掲載の規約](https://obsproject.com/forum/threads/forum-resource-and-ip-policy.195980/) (2026 年 7 月 29 日更新) は、全部または大部分を AI のコーディングツールで書いたものを掲載しません。配信プラグイン倉庫くんは、AI の使用の有無にかかわらず同じ条件で掲載します。掲載すると、プラグインのファイルは誰でも GitHub から無料で入手でき、コードはライセンスの条件にしたがって誰でも商用利用・再配布できます。

動画: [AI で OBS Studio のプラグインを作って公開する](https://youtu.be/fHonQmddp7A) / 記事 (英語): [Build & Publish OBS Plugins with AI — Plugin Soko-kun](https://allegromoltov.medium.com/build-publish-obs-plugins-with-ai-plugin-soko-kun-ede9c92b7589)

### 背景

OBS Studio のプラグインは GitHub のリポジトリやフォーラムの投稿に散らばっています。そのため、利用者と AI エージェントには、プラグインを見つけることも、ダウンロードするファイルが作者の公開したものであると確かめることも難しい状況です。配信プラグイン倉庫くんは、作者が GitHub から登録したプラグインを掲載し、作者が GitHub Releases で公開したファイルへ案内します。版を掲載する前に、リリースが不変であること、すべてのファイルにそのリポジトリのリリースのワークフローが作った証明 (build provenance attestation) があること、既知のマルウェアのデータベースである MalwareBazaar に該当が無いことを確かめます。あわせて、掲載中の版からの変更を検査し、公開している[審査の基準](docs/design/review-criteria.md)にしたがってリポジトリの開発の実践をレビューします。検査を通っても、安全は保証されません。

### 使い方

MCP クライアントを `https://soko-kun.a11v.dev/mcp` に接続します。

```sh
# Claude Code
claude mcp add --transport http plugin-soko-kun https://soko-kun.a11v.dev/mcp

# Codex
codex mcp add plugin-soko-kun --url https://soko-kun.a11v.dev/mcp
```

旧い URL `https://soko-kun.allegromoltov.jp/mcp` を登録している場合は、`claude mcp remove <名前>` か `codex mcp remove <名前>` で消してから、新しい URL を登録します。旧い URL のままではサインインできません。

検索と詳細の取得は、サインインなしで使えます。自分が管理するリポジトリを登録するときは、先に GitHub でサインインします。Claude Code では `/mcp` を、Codex では `codex mcp login plugin-soko-kun` を実行します。そのうえで「この GitHub リポジトリの OBS プラグインを登録して」のように話しかけます。新しいリリースは自動で取り込みます。作者は、リリースの前に「このプラグインの掲載の条件を確かめて」、リリースのあとに「新しい版の掲載の状況を確かめて」のように話しかけて確かめられます。

掲載の条件、セキュリティの方針、問題の通報の方法は Web サイトに記載しています。[配信プラグイン倉庫くんとは？](https://soko-kun.a11v.dev/about)、[掲載ポリシー](https://soko-kun.a11v.dev/policy)、[プラグインを登録する](https://soko-kun.a11v.dev/submit)、[セキュリティと免責](https://soko-kun.a11v.dev/security)、[通報](https://soko-kun.a11v.dev/report) を参照してください。

本サービスの脆弱性は、[Private vulnerability reporting](https://github.com/AllegroMoltoV/plugin-soko-kun/security/advisories/new) で報告してください。

### プラグインの作者向けの Claude Code のスキル

このリポジトリは Claude Code のプラグインのマーケットプレイスを兼ねています。プラグイン `soko-kun-plugin-dev` には、スキル `streaming-plugin-dev` が入っています。このスキルは、OBS Studio のプラグインを開発し、公開するまでのプロセスを扱います。企画、obs-plugintemplate からの雛形の作成、OBS と CI での検証、ビルドの来歴の証明と不変のリリース、本サービスへの掲載を扱います。シェルで次のコマンドを実行して導入します。

```sh
claude plugin marketplace add AllegroMoltoV/plugin-soko-kun
claude plugin install soko-kun-plugin-dev@plugin-soko-kun
```

Claude Code のセッションの中では、`/plugin marketplace add AllegroMoltoV/plugin-soko-kun` のあとに `/plugin install soko-kun-plugin-dev@plugin-soko-kun` を実行します。OBS のプラグインの制作や公開を頼むと、Claude Code がこのスキルを使います。`/soko-kun-plugin-dev:streaming-plugin-dev` で呼び出すこともできます。スキルの本文は英語で、[plugins/soko-kun-plugin-dev/](plugins/soko-kun-plugin-dev/) にあります。

### 内容物

[ダウンロード統計の分担](docs/design/architecture.md#ダウンロード統計の分担)に、週間ランキングの集計と掲載条件をまとめています。

| パス | 内容 |
| --- | --- |
| `src/` | Worker のソースコード (MCP、OAuth、Web カタログ、定期処理) |
| `migrations/` | D1 のスキーマのマイグレーション |
| `scripts/` | 管理コマンド |
| `test/` | テスト |
| `.github/` | CI、CodeQL、配備、証明の検証のワークフロー、Dependabot、寄付の設定、セキュリティの方針 |
| `wrangler.jsonc` | Cloudflare Workers の設定 |
| `server.json` | 公式の MCP Registry への登録の定義 |
| `glama.json` | Glama のサーバーの掲載の保守者 |
| `docs/` | 設計文書、用語集、決定事項の記録 |
| `.claude-plugin/` | Claude Code のプラグインのマーケットプレイスの定義 |
| `plugins/` | プラグインの作者向けのスキルを入れた Claude Code のプラグイン |
| `LICENSE` | MIT License |

ローカルでの開発の手順は [docs/operations/local-development.md](docs/operations/local-development.md) にあります。

### AI 利用開示

本サービスとプラグインの作者向けのスキルは、ほぼすべての工程を Anthropic Claude Code で開発しました。Codex からの利用の確認には、OpenAI Codex を使用しました。スキルは、作者が OBS Studio のプラグインを作った記録をもとにしています。作者は要件と設計の方針を決め、Web の画面と文書を確認しています。マージ・配備・リリースは、別の Claude Code のエージェントによる独立したレビューを経て行います。

### 謝辞

審査の基準は、宇田川海斗さん (umireon) が OBS のプラグイン開発について公開している資料を出発点にしています。知見を公開してくださっていることに感謝します。出典は [審査の基準](docs/design/review-criteria.md#基準の出典) にまとめています。

## 更新履歴

- 0.3.33 (2026-12-13): attestation の直し方で、証明を作るジョブを、リリースのタグで動いた実行の中のジョブ (リリースを作るジョブなど) に直しました。0.3.32 の文は、配布物をビルドするジョブに証明を作らせるよう読め、ビルドとリリースを別のジョブで行うテンプレートと合いませんでした。
- 0.3.32 (2026-12-13): 掲載の条件 attestation の直し方に、配布物をリリースのタグで動いたワークフローでビルドし、証明を作ることを足しました。これまでは、main の push で作った証明付きの配布物をリリースに載せる構成を、直し方の文では防げませんでした。
- 0.3.31 (2026-12-12): 定期処理が例外で終わった起動を、管理者の Discord のチャンネルへ知らせるようにしました。これまでは通知の前に起動を抜けていたため、後段の不具合で毎回失敗しても通知が届きませんでした。通知には例外の名前だけを載せます。例外の内容は Workers のログで確かめます。あわせて、モックの無い外部呼び出しをテストの失敗にしました。運用の文書も、今の設定と実装に合わせました。
- 0.3.30 (2026-12-12): MalwareBazaar の照会でマルウェアと判定した配布物が、同じ定期処理の同期でリリースから外された場合と、掲載していた版から先に外されていた場合に、プラグインが停止にならなかった不具合を直しました。詳細ページのダウンロードボタンが、本体より名前の順で先に並ぶ検査値や署名のファイル (`*.sha256`・`SHA256SUMS*` など) を指していた不具合を直し、`get_plugin` の `kind` にこれらを示す `checksum` を足しました。宣言した OS の掲載の条件では、対応 OS の表示と同じく、デバッグ用のシンボルの配布物を数えないようにしました。告知ページの案内から掲載の期間の句を除き、配布物の SHA-256 で判断してもらう形にしました。掲載の期間の記録が、実際の掲載より遅れて始まるためです。
- 0.3.29 (2026-12-11): 作者向けのスキル streaming-plugin-dev を、審査の各項目を満たす時点と審査の ID を書く形に書き直しました (スキル 1.0.10〜1.0.14)。条件の中身と直し方は審査の基準と確認のモードに任せ、分量は前の 12% になりました。サイトの 7 言語の案内、llms.txt、スキルのプラグインの README と説明を、OBS Studio のプラグインを開発し、公開するまでのプロセスを扱うスキル、という説明に合わせました。
- 0.3.28 (2026-12-11): 推奨の項目 `repository-protection` を、作者の意図しない変更から既定のブランチを守る目的で定め直しました ([ADR 0020](docs/decisions/0020-repository-protection-purpose.md))。既定のブランチに適用される有効な規則に、PR の必須・強制 push の禁止・削除の禁止があれば満たし、承認の人数は問いません。タグの ruleset は条件から外しました。規則は GitHub が集約したものを読むため、規則を複数の ruleset に分けた設定、ブランチの名前で指定した ruleset、組織の ruleset も数えます。1 人で開発する作者には、承認 0 で PR を必須にし、ruleset に例外を置かない設定を案内します。これまで案内していた承認 1 名と管理者の例外の設定も満たします。作者向けのスキルを 1.0.7 にし、新しい設定へ移す手順を書きました。
- 0.3.27 (2026-12-10): MCP の `get_plugin` の配布物の一覧 (`files`) に、名前から推定した配布物の種類 (`kind`) を足しました。デバッグ用のシンボルは `debug`、ソースの一式は `source`、それ以外は `plugin` です。プラグインの対応 OS には、デバッグ用のシンボルの配布物の OS を数えないようにしました。あわせて、`obs-src-switcher-1.0-windows.zip` のように名前に `src` や `source` を含む本体をソースと判定し、OS の推定とダウンロードボタンから外していた不具合を直しました。ソースと判定するのは、`source` か `src` の語を含む配布物のうち、その語が拡張子の直前か版の番号より後ろにあるものと、OS を示す語も拡張子も無いものです。Windows のデバッグ用のシンボルの書庫 (`*-pdb.zip` など) も、デバッグ用として扱います。
- 0.3.26 (2026-12-10): 既定のブランチの ruleset を勧める作者向けの案内とレビューの指摘に、ruleset の対象を既定のブランチ (`~DEFAULT_BRANCH`) にする条件を書きました。`refs/heads/main` のようにブランチの名前で指定した ruleset は、レビューで数えません。そのような ruleset があるときは、ruleset を足さずに対象を変えるよう案内します。
- 0.3.25 (2026-12-10): 定期処理の異常を、管理者の Discord のチャンネルへ知らせるようにしました。対象は、定期処理が予算切れで途中で止まった起動と、同期の成功が 0 件で失敗が 3 件以上の起動です。同じ異常の通知は 24 時間に 1 回までで、異常が続く間は 24 時間ごとに知らせ直します。
- 0.3.24 (2026-12-10): マルウェアを検出した版のあるプラグインで、その配布物がリリースから外されると、プラグインの停止が解けて掲載に戻る不具合を直しました。マルウェアを検出した版の記録があれば、配布物の有無によらず停止のまま残します。あわせて、管理者が版を止めたあとに、プラグインの概要が GitHub の説明に追従し始める不具合を直しました。止めた版がある間は、それより新しい版が掲載されるまで概要を固定します。
- 0.3.23 (2026-12-10): 画面の下部にある、姉妹サービスの音のプラグイン倉庫くんへのリンクを、音のプラグイン倉庫くんの新しいドメイン `https://audio-soko-kun.a11v.dev` にしました。旧いドメインからも転送されますが、転送を経ずに開けます。
- 0.3.22 (2026-12-09): 定期処理で、掲載のプラグインが 16 件以上になると、同期が 1 回の起動の D1 のクエリの予算を使い切り、後の段に届かない不具合を直しました。届かなくなっていたのは、説明文の機械翻訳と説明の画像の表示用の画像の作成です。マルウェアの照会がある起動と、17 件以上では、ダウンロード数の記録と README の照合にも届かなくなる状態でした。同期の間は、後の段が使う分を取り分けます。そのかわり、変化の無いプラグインだけの起動では、1 回で同期するプラグインは最大 13 件になり、プラグインが多いほど同期の間隔が延びます。
- 0.3.21 (2026-12-09): 倉庫くんのドメインを `https://soko-kun.a11v.dev` に移しました。旧いドメイン `https://soko-kun.allegromoltov.jp` へのアクセスは、同じページへ 308 で転送します。MCP の接続先は `https://soko-kun.a11v.dev/mcp` です。旧い URL を登録したままでは作者のツールにサインインできないため、登録し直してください。旧い URL のまま接続している AI エージェントには、登録のし直しを案内します。
- 0.3.20 (2026-12-09): 倉庫くんを新しいドメイン `soko-kun.a11v.dev` へ移す準備として、新しいドメインでも配信を始めました。正規の URL はまだ `soko-kun.allegromoltov.jp` です。あわせて、移した後に旧いドメインへの要求を新しいドメインへ 308 で転送する仕組みと、旧い URL のまま MCP に接続している AI エージェントへ登録のし直しを案内する仕組みを入れました。どちらも、移すまでは働きません。
- 0.3.19 (2026-12-09): プラグインの新しい版の検査で、README などに足されたリンクのうち、倉庫くんの新しいドメイン `soko-kun.a11v.dev` へのリンクを、外部へのリンクとして数えないようにしました。倉庫くんを新しいドメインへ移す準備です。旧いドメインへのリンクも、これまでどおり数えません。
- 0.3.18 (2026-12-08): プラグインの詳細ページのダウンロードボタンを、対応する OS ごとに 1 つずつ出すようにしました。これまではボタンが 1 つだけで、どの配布物を指すかが決まっていなかったため、Windows 版があるのに Linux 版を指したり、デバッグ用のシンボルのファイルを指したりするプラグインがありました。デバッグ用のファイルとソースの一式は、ボタンにせず「配布物と検査」にだけ出します。
- 0.3.17 (2026-12-08): プラグインの詳細ページのダウンロードの枠に、「説明と使い方を見る (GitHub)」のボタンを足しました。押すと、プラグインのリポジトリの README の位置が開きます。これまでは、基本情報の表のリポジトリのリンクからしかたどれませんでした。
- 0.3.16 (2026-11-27): 「Google AI で検索」で Google の AI モードに渡す質問の文に、出力に製品の URL を含めるよう頼む 1 文を足し、カタログの URL からクエリを外しました。回答に製品の URL が出やすくなります。中国語の空欄のときの文も直しました。
- 0.3.15 (2026-11-27): 検索のボタンに「検索」の文字を足し、AI のボタンを星の図と「Google AI で検索」の文字にして、2 つを同じ見た目で並べました。幅の広い表示では入力欄の横に、スマホでは入力欄の次の行に置きます。上部の帯とトップで同じ文言にし、英語などで上部の帯の言語のボタンが次の行の左端に落ちる崩れを直しました。
- 0.3.14 (2026-11-27): 検索欄の横に「Google の AI で探す」のボタンを足しました。検索欄の文を Google の AI モードに渡し、倉庫くんに掲載されているプラグインから合うものを別のタブで答えてもらいます。プラグインの名前を知らなくても、やりたいことを自分の言葉で書いて探せます。倉庫くんは自然文の検索を持たず、ページの初期表示にスクリプトや外部への通信を足していません。
- 0.3.13 (2026-11-25): 同期 1 件で使う D1 のクエリの見積もりを、実際の最大の 4 件に直しました。これまでは 3 件と見積もっていたため、予算の残りが少ない起動では同期の途中で予算を超え、記録・ダウンロード数・翻訳・プレビューの処理を飛ばしていました。
- 0.3.12 (2026-11-24): 同期とダウンロード数の記録で、1 つのリポジトリが GitHub の応答の異常や通信の失敗を返し続けても、ほかのプラグインの処理を止めないようにしました。失敗したプラグインは次へ回し、成功を挟まずに GitHub の利用不可 (5xx など) が 3 件続いたときだけ、GitHub 全体の障害として同期を止めます。運営者以外の作者がプラグインを登録したら、管理者に通知するようにしました。
- 0.3.11 (2026-11-23): MalwareBazaar の照会の試行を、続けて失敗した回数で数えるようにしました。結果が確定したら 0 に戻し、続けて 5 回失敗した版は管理者の確認待ちにして管理者に通知します。管理コマンド retry-scans と retry-all-scans で、管理者が照会をやり直せます。照会の通信の失敗や形の合わない応答は、その配布物の失敗として数え、ほかの配布物の照会と定期処理の後段を続けるようにしました。
- 0.3.10 (2026-11-23): 証明の検証で、GitHub や Sigstore の一時的な障害を本物の検証の失敗と区別するようにしました。証明と信頼の根の取得を、通信を使わない照合と分けます。一時的な障害は試行を数えて次の起動でやり直し、上限に達したら管理者の確認待ちにします。管理コマンド retry-attestations に --include-failed を足し、管理者が失敗の扱いになった検証もやり直せるようにしました。
- 0.3.9 (2026-11-23): 証明の検証のワークフロー verify.yaml を 3 つのジョブに分け、第三者の配布物とソースを処理するジョブが GitHub Actions の OIDC のトークンを取れないようにしました。公式 MCP Registry は、トークンの所有者だけで io.github.AllegroMoltoV/* への公開を許すため、そのジョブでツールの脆弱性を突かれると、Registry の登録を書き換えられるおそれがありました。あわせて、MCP Registry への公開を、配備のワークフローの最後のジョブで OIDC の認証を使って行うようにしました。
- 0.3.8 (2026-11-23): Medium の紹介記事へのリンクを、README と登録のページと /llms.txt に足しました。トップページの横の欄「AI エージェントから使う」に、OBS のプラグインを作って公開したいときはサイトの URL を AI エージェントに読ませればよいことと、/llms.txt へのリンクを足しました。
- 0.3.7 (2026-11-23): AI で OBS のプラグインを作る人が倉庫くんを見つけやすくしました。README の冒頭と登録のページに、Claude Code のスキルの導入、OBS Forums の規約が AI で書いたものを掲載しないのに対し倉庫くんは AI の使用の有無にかかわらず同じ条件で掲載すること、紹介の動画を足しました。サイトの説明文に Claude Code で作って掲載できることを足し、AI エージェント向けの案内 /llms.txt を置きました。
- 0.3.6 (2026-11-19): 停止したプラグインと掲載を終えたプラグインのページで、最後に掲載していた版の表示名と対応 OS を出すようにしました。0.3.5 では、検査を通っていない新しい版 (乗っ取りの兆候で止めた版など) の名前が出ていました。掲載したことの無いプラグインはリポジトリ名を出し、作者向けの list_my_plugins にだけ、新しい版の名前を返します。
- 0.3.5 (2026-11-19): 表示名と対応 OS を版ごとに保存し、掲載中の版の値を表示するようにしました。これまでは、確認待ちや条件を満たさない新しい版の宣言ファイルの値が、掲載中の版の表示に出ていました。
- 0.3.4 (2026-11-19): 無料のタグを付け分けました。有料の機能か外部の有料サービスを申告したものは「入手は無料」、それ以外は「無料」です。すべてを「入手は無料」にすると、無料のプラグインに留保の含みが付くためです。作者向けの最重要の文に、有料の機能や外部の有料サービスは申告が要り、申告が無いと無料と表示されることを足しました。
- 0.3.3 (2026-11-19): 有料のタグを「有料の機能あり」(作者への支払いで解放する機能) と「外部の有料サービスが必要」(別の会社への支払い) に分けました。0.3.0 では 1 つのタグにまとめていたため、外部の有料 API を使うだけのプラグインに、作者に払う追加機能があるように見えていました。「無料」のタグは、使うのも無料と読めないよう「入手は無料」にしました。
- 0.3.2 (2026-11-19): ヘッダーの副題を「無料で入手できる OBS Studio 向けプラグインの倉庫」にし、注意の帯の「非公式で無料のサービス」から「無料」を外しました。ファイルの入手とサービスの利用の、どちらが無料かを取り違えないようにするためです。詳細ページの料金と利用の条件に「商用利用」の行を足し、コードはライセンスの条件にしたがって商用利用できること (倉庫くんが確認) と、同梱素材の制限 (作者の申告) を分けて示します。一覧と詳細ページに、全件に「無料」のタグを、同梱素材の制限を申告したものには「素材に商用利用の制限あり」を、それ以外には「商用利用可」のタグを付けました。2つは同時に出しません。登録と掲載方針のページの先頭と、MCP の `submit_plugin` の説明・確認のモードの結果 (`important`)・サーバーの説明の作者向けの部分の先頭に、掲載するとファイルは誰でも無料で入手でき、コードは誰でも商用利用・再配布できることと、商用利用を制限する同梱素材は申告が要ることを示す文を置きました。
- 0.3.1 (2026-11-19): `list_my_plugins` の理由のコード `license_pending` に、再開の目安 (`resumesAt`) を返すようにしました。0.3.0 では空になっていました。本サービスの処理を待つ理由のすべてに目安があることを、テストで確かめます。
- 0.3.0 (2026-11-19): 掲載の条件に `open-source-license` を加えました。コードのライセンスが、版のタグの時点で OSI の承認か FSF の自由の認定を持つ版だけを掲載します。この条件は、この仕組みより前に掲載した版にも当てます。掲載中の全版のライセンスは GPL-2.0 で、マイグレーションで版ごとの値を書いたため、掲載は外れません。登録の理由のコードに `license_unrecognized` と `license_not_open` を足しました。ソースを公開せず有料の配布物だけを配るプラグインは、購入の前に中身を検査できないため掲載しません。`.soko-kun/config.json` で、有料の機能 (`paidFeatures`)・外部の有料サービス (`paidServices`)・同梱の素材の制限 (`restrictedAssets`)・支援のページ (`supportUrl`) を申告できます。申告は作者によるもので、運営者は確かめません。値の誤りは掲載を止めず、`list_my_plugins` の `notices` で知らせます。掲載中の版に申告が無いときも `notices` で知らせます。詳細ページと MCP の `search_plugins`・`get_plugin` に、ライセンスとその判定の結果、作者の申告を分けて示します。`search_plugins` は、`excludePaid` と `excludeRestrictedAssets` で申告をもとに絞り込めます。どちらも申告の無いプラグインは除きません。推奨の項目 `pricing-declaration` で、README と申告の食い違いを指摘します。新しい版の検査の外部呼び出しが 1 件増えたため、1 回の起動の MalwareBazaar の照会の上限を 9 件にしました (ADR 0018)。
- 0.2.22 (2026-11-18): MCP の応答で、プラグインの表示名と配布物の名前を `untrusted` の枠に入れて返します。対象は `search_plugins`・`get_plugin`・`list_my_plugins` です。レビューの指摘の説明文と根拠も `untrusted` の枠に入れ、根拠のファイルと行を 200 文字までに切り詰めます。対象は `list_my_plugins` と `submit_plugin` の確認のモードです。作者やリポジトリに書き込める者が、これらの文字列で利用者や作者の AI へ文を届けられないようにするためです。指摘には、ルールの判定か LLM の判定かを示す `judgedBy` を足しました。値は項目の定義で決め、LLM が偽れる説明文の接頭辞 `Checked by rules` には頼りません。ダウンロードの URL は配布物名を含みますが、配布物を指すため枠の外に置きます。管理コマンド `pending` は、掲載中の版より前に公開された版を表示しないようにしました。承認しても掲載されず、確認待ちに見えていたためです。
- 0.2.21 (2026-11-17): `submit_plugin` の確認のモードで、既定のブランチを名前ではなく `HEAD` で指して読みます。`release/1.x` のように `/` などを含む名前のブランチを既定にしたリポジトリで、確認のモードが結果を返さず内部エラーになっていたためです。
- 0.2.20 (2026-11-17): 推奨の項目 `agent-editor-config` を加えました。リポジトリのファイルの一覧に、エージェントとエディターの設定 (`CLAUDE.md`・`AGENTS.md`・`.claude/`・`.vscode/` など) があれば、当たった場所を推奨の指摘として返します。これらのファイルも審査の対象のままにし、作者が意図せず公開したものを外せるようにするためです。定義は姉妹版の音のプラグイン倉庫くんと同じです。
- 0.2.19 (2026-11-16): `submit_plugin` の確認のモードでも、README 以外の文書を新しい版の検査と同じ選び方で照合します。照合できなかったときも重大の指摘にします。作者が不変のリリースの公開の前に当たりを直せるようにするためです。`list_my_plugins` の `checkAgainAfter` を、検査の上限の時刻から、次に確かめる時刻 (次の定期処理の区切りの 5 分後) に改めました。作者の AI が上限の時刻を完了の見込みと読み、重大の指摘で確認待ちになった後も待ち続けていたためです。
- 0.2.18 (2026-11-16): `list_my_plugins` と `submit_plugin` の確認のモードで、差分の規則の当たりのファイル名とレビューで読まなかったファイルのパスを `untrusted` の枠に入れ、200 文字までに切り詰めて返します。2 つのツールの説明に `untrusted` の扱いを書きました。リポジトリに書き込める者が、ファイル名で作者の AI へ文を届けられないようにするためです。
- 0.2.17 (2026-11-16): 新しい版の検査で GitHub に渡す参照を、タグの名前から記録済みのコミット SHA に替えました。差分・宣言ファイル・レビューのファイルをそのコミットで読み、コミット SHA はタグの完全な参照名 (`refs/tags/<タグ>`) で解決します。タグと同じ名前のブランチで検査の対象を変えられないようにするためです。
- 0.2.16 (2026-11-16): Web のカタログのフッターに、姉妹サービスの音のプラグイン倉庫くん (DAW 用のオーディオプラグイン) へのリンクを置きました。表示中の言語を引き継ぎます。
- 0.2.15 (2026-11-16): 検索 (MCP の `search_plugins` と Web のカタログ) で、プラグインの表示名 (`.soko-kun/config.json` の `name`) にも照合します。表示名にだけある語で検索しても見つからない不具合を直しました。
- 0.2.14 (2026-11-15): `submit_plugin` の確認のモードの上限にかかったとき、次に使える時刻 `resumesAt` を返し、上限が GitHub アカウントごとであることを伝えます。作者のスキルの、リリースの zip をポータブル版の OBS で確かめる手順に、配置の置き直しを書きました。公式 MCP Registry への登録の手順書を実態に合わせました。文脈を持たないセッションが公開の資料だけでプラグインを作り掲載した試行で、作者が詰まった箇所を直したものです。
- 0.2.13 (2026-11-15): 版やプラグインが管理者の確認待ちになったとき、管理者だけが見られる Discord のチャンネルへ、確認待ちの理由ごとに 1 回通知します。誤検出のたびに審査の規則を緩めず、管理者が気づいて承認できるようにするためです。乗っ取りの兆候の差分の規則で、細工したパスや行により検知を逃れられた経路を塞ぎました。定期処理のログのダウンロード数を記録した件数を、プラグインの件数で数えるようにしました。
- 0.2.12 (2026-11-15): 掲載の後も、既定のブランチの README を 1 日 1 回、審査の基準 `no-security-bypass` と `no-terminal-paste` で照合します。新しい版のレビューはタグの時点の README を照合するため、掲載の後に足された案内を次の版まで検知できなかったためです。最初の照合は基準の記録だけにし、基準に無い案内が現れたら、管理者が確かめるまでプラグインのどの版も掲載しません。管理コマンドの `pending` に、この確認待ちと、掲載中の版のリリースノートの確認待ちを表示し、`approve-readme` で解けるようにしました。
- 0.2.11 (2026-11-15): `submit_plugin` の確認のモードで、リリースがまだ無いときも、リリースを要る条件を未判定として直し方とともに返し、既定のブランチの `.soko-kun/config.json` の形を確かめます。不変のリリースは公開の後に直せないため、作者が公開の前に問題に気づけるようにしました。`list_my_plugins` の再開の目安の時刻を、版の公開の時刻からの上限にし、呼ぶたびに後ろへ動かないようにしました。1 人で開発する作者向けに、ブランチの ruleset の例外にリポジトリの管理者を「For pull requests only」で足す設定を案内します。作者向けのページに、確認のモードのサインイン、下書きに配布物を添付してから公開する手順、否定の文でも照合に当たることを書きました。姉妹版の音のプラグイン倉庫くんの、作者の目線での試行で見つかった問題を直したものです。
- 0.2.10 (2026-11-15): 審査の基準 `no-security-bypass` と `no-terminal-paste` で、リリースノートと README 以外の文書も照合します。リリースノートは同期とダウンロード数の記録で受け取る本文をその場で照合し、本文は保存しません。承認の後に本文を編集して案内を足した版は、承認を取り消して管理者の確認待ちに戻します。README 以外の文書は、検証のワークフローが通信の検出と同じ取り出しで照合し、照合の型は Worker と共有するファイルに置きました。照合の結果が期限までに届かなかった版は、2 つの項目を重大の指摘にします。
- 0.2.9 (2026-11-15): レビューの README を、GitHub がリポジトリの画面に表示するものを GitHub の README の API で取得し、そのパスで照合します。`README.md` 以外の名前の README で、`no-security-bypass` と `no-terminal-paste` の照合を逃れられた欠陥を直しました。通信の API の検出は、拡張子とディレクトリで絞らず、`.git` を除くすべてのテキストファイルを探します。`#include` で取り込むファイルや `build` 配下に置いた通信の処理を見逃していたためです。検証のワークフローで第三者のソースを取り出すときに、時間とディスクの上限を付けました。AI Gateway のログで姉妹版と消費を区別できるよう、Workers AI の呼び出しにサービス名を付けます。詳細ページで止めた版の警告をダウンロードボタンより上に出し、`/submit` の理由の一覧に `name_reserved` を足し、連絡先のページで言語を切り替えたときの 404 を直しました。`obs -p` と `obs -m` も OBS の起動に数えます。作者向けの案内と設計書の、実装と食い違う記述を直しました。
- 0.2.8 (2026-11-15): 審査の基準 `ci-scenario-tests` で、ワークフローが OBS Studio を起動すれば、テストを実行する行が無くても満たすようにしました。公開のスキルが案内する、公式の OBS を起動して確かめる方式が満たさない判定になっていたためです。そのかわり、OBS の導入や版の表示のように起動ではない行は数えません。ワークフローから呼ぶスクリプトの中の起動は読まないことを、審査の基準とスキルに書きました。ルールの判定不能の説明も `Checked by rules` で始め、LLM の指摘と区別できるようにしました。作者に返す応答の例、用語集、ADR、運用の文書の、実装と食い違う記述を直しました。
- 0.2.7 (2026-11-15): 審査の基準 `no-security-bypass` を、LLM ではなくルールで判定します。README で macOS の隔離属性の除去や Windows Defender の無効化を案内するリリースは、否定の文脈でも重大の指摘として管理者の確認待ちにします。ダウンロードしたスクリプトをシェルに渡して実行させる案内を、新しい基準 `no-terminal-paste` で同じく判定します。どちらも姉妹版の音のプラグイン倉庫くんの実装を写しました。README は最初に 128 KB まで読み、それを超える README と読めなかった README は、この 2 つの基準で重大の指摘にします。`ci-scenario-tests` を LLM からルールの判定に移し、同じ版でも判定が回によって分かれる問題を直しました。CI のワークフローがテストを実行し、テストのソースが libobs を初期化するか、ワークフローが OBS Studio を起動すれば満たします。テストのソースは `#include` をたどって 3 件まで読みます。1 件の検査の外部呼び出しの上限は 26 件になりました。定期処理の予算の算式を単体テストで固定しました。
- 0.2.6 (2026-11-15): 定期処理で、新しい版の検査を同期より先に行います。登録済みのプラグインの同期で外部呼び出しの予算を使い、新しい版の検査が始まらない不具合を直しました。検査の失敗や予算の超過では、同期などの後段を止めません。そのリポジトリだけの GitHub の失敗は試行に数え、2 回で管理者の確認待ちにします。管理コマンド `pending` に版の公開からの経過時間を出します。証明の検証が試行を使い切った版を、作者に対応不要と返し続けず、管理者の確認待ちとして返します。管理者が検証をやり直す管理コマンド `retry-attestations` を足しました。バイナリを削除しただけの差分を乗っ取りの兆候に数えません。証明の検証の結果の受け口で、同じ配布物の結果を 2 つ含む要求を拒否し、検証待ちの条件を 1 か所にまとめました。MCP の案内に審査の基準の URL を加え、運用の文書の欠けを埋めました。差分の検査、受け口、運用の文書の改善の一部は、姉妹版の音のプラグイン倉庫くんの実装にならいました。
- 0.2.5 (2026-11-15): 本番の Workers AI の呼び出し (レビューと翻訳) を AI Gateway に通し、その支出の上限で、姉妹版と合わせた費用を止めます。上限に達したときは、無料枠の不足と同じく、新しい版のレビューを 1 時間ごとにやり直し、確認のモードは件数に数えずに今は使えないと返します。`package-lock.json` の版の食い違いを直しました。
- 0.2.4 (2026-11-15): 新しい版のタグのコミットが既定のブランチの履歴に無ければ、乗っ取りの兆候 (`tag-not-on-default-branch`) として管理者の確認待ちにします。比べるのはタグの名前ではなく、証明と結び付いた版のコミットです。推奨の項目に、既定のブランチとリリースのタグを ruleset で守ること (`repository-protection`) を足し、作者向けの案内と公開のスキルに設定の仕方を書きました。
- 0.2.3 (2026-11-14): 新しい版のソースのコードから通信の API の使用を GitHub Actions で検出し、結果をレビューに事実として渡します。通信の API があるのに README が外部への送信に一切触れていない版は、管理者の確認待ちにします (ADR 0016)。
- 0.2.2 (2026-11-14): 名前を変えたプラグインで、古い版のリリースとダウンロードの URL が旧い名前のまま表示される不具合を直しました。
- 0.2.1 (2026-11-14): 開発の実践のレビューを、機械的に決まる項目はルールで、文章の意図を読む項目だけを LLM で判定する形に改め、LLM にはルールで計算した事実を渡します。入力に無い知識が要る項目は判定しません (ADR 0016)。リポジトリの名前の変更と移管を ID で追い、旧い URL を転送し、所有者が変わった後の新しい版は管理者が確かめます (ADR 0015)。Workers AI の無料枠が足りないときは 1 時間ごとにレビューをやり直し、証明の検証のワークフローを定期処理から起動します。作者向けのスキルを Claude Code のプラグインとして同梱しました。
- 0.2.0 (2026-11-13): 新しい版の掲載の条件に、不変のリリース、証明の検証、exe と msi の禁止を加えました。掲載中の版からの変更の検査と、LLM による開発の実践のレビューを足し、結果と直し方を作者の AI エージェントへ list_my_plugins と確認のモードで返します。検査を通っていない版はエンドユーザーに見せず、止めた版は告知ページで知らせます。作者は .soko-kun/config.json で表示名と載せる OS を指定できます。
- 0.1.2 (2026-11-11): 複数の言語で書かれた概要を 1 つの訳にまとめ、訳を Markdown の記号で飾らないよう、機械翻訳を直しました。詳細ページの説明の画像を軽い WebP で表示し、GIF は押したときだけ再生します。
- 0.1.1 (2026-11-10): 検索の照合の対象に概要の機械翻訳を加えました。詳細ページにビルドに使った OBS の版と構造化データを出します。MCP のツールに説明と注釈を加え、公式の MCP Registry に登録しました。
- 0.1.0 (2026-11-09): https://soko-kun.allegromoltov.jp で公開しました。MCP での検索・詳細の取得・登録、閲覧専用の Web カタログ (7 言語)、MalwareBazaar との照合、ロゴと説明の画像、ダウンロード数を提供します。
- 0.0.0 (2026-11-09): リポジトリを作成しました。

---

<img src="https://raw.githubusercontent.com/AllegroMoltoV/a11v-dev/main/site/assets/logo-on-light.svg#gh-light-mode-only" alt="a11v lab" width="120"><img src="https://raw.githubusercontent.com/AllegroMoltoV/a11v-dev/main/site/assets/logo-on-dark.svg#gh-dark-mode-only" alt="a11v lab" width="120">

by [a11v lab](https://a11v.dev/soko-kun).

a11v lab のロゴは、このリポジトリのライセンスの対象外です。 / The a11v lab logo is not covered by this repository's license.
