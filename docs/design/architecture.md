# アーキテクチャ

配信プラグイン倉庫くんの構成要素と、要求の流れを説明します。各要素の詳細は、本文中で示す設計文書に記載します。

## 全体像

本サービスは、Cloudflare Workers 上の 1 つの Worker で動きます。Worker は、MCP エンドポイント・OAuth の認可サーバー・Web カタログ・定期処理・証明の検証の受け口を兼ねます。永続データは D1 に置き、OAuth の状態は KV に置きます。Workers AI は、プラグインの概要の機械翻訳と、新しい版の開発の実践のレビューのうち、文章の意図を読む項目の判定に使います。

本番の Workers AI の呼び出しは、AI Gateway `soko-kun-ai` を通します。ゲートウェイの支出の上限 (2026-11-15 の時点で 1 日 0.2 米ドル) で、同じ Cloudflare のアカウントを使う姉妹版の音のプラグイン倉庫くんと合わせた費用を止めます。上限に達したときの扱いは [検査と同期](scanning.md) に記載します。Cloudflare のアカウントは Workers Paid を続けます。本番の CPU 時間が無料プランの上限を一貫して超えるためです ([ADR 0017](../decisions/0017-continue-workers-paid.md))。コードは、本サービスが 1 回の起動に設ける予算 (外部呼び出しと D1 のクエリ) と読み込みの上限の内で動作するよう作り、Paid の上限に合わせて広げません。外部呼び出しの予算は、GitHub のレート制限と費用を抑える役目も持つためです。

配布物の証明の署名の検証だけは、Worker の外で行います。検証の CPU 時間が 1 件あたり 24〜45 ms で、配布物の数だけ Worker の 1 回の起動に積み重なるため、本サービスのリポジトリの GitHub Actions のワークフロー `verify.yaml` が検証し、結果を Worker へ送ります。この判断は [ADR 0014](../decisions/0014-attestation-verification-in-actions.md) に記載しています。

単一の Worker にまとめるのは、構成要素と運用の手間を最小にするためです。MCP と Web は共通のドメインロジックを使います。そのため、検索の条件や掲載状態の算出が経路によって食い違うことはありません。ホスティング基盤の判断は [ADR 0001](../decisions/0001-hosting-cloudflare-workers-free.md) に記載しています。

本サービスは、プラグインの情報の正を GitHub に置きます。D1 が保持するのは、GitHub から取得した情報の写しと、本サービス固有の情報です。固有の情報は、検査結果・新しい版の検査とレビューの結果・証明の検証の結果・管理停止・止めた版の記録・掲載の期間・旧い URL の ID・登録の記録・レート制限の記録・概要の機械翻訳・ロゴと説明の画像・日次点検の進捗・復旧用の旧集計履歴・統計の受信結果です。配布物のファイルは保持せず、利用者は GitHub から直接ダウンロードします。

```mermaid
flowchart LR
  agent[MCP クライアント] -->|/mcp| router
  browser[ブラウザー] -->|/ と /plugins/...| router
  cron[Cron Trigger 15 分ごと] --> scheduled
  verify[GitHub Actions verify.yaml 15 分ごと] -->|/internal/attestations/... OIDC のトークン付き| router
  subgraph worker[Worker]
    router[ルーター]
    router -->|未認証の要求| mcpPublic[MCP ハンドラ 認証なし]
    router -->|Authorization ヘッダー付き または 認証を要するツール| rs[リソースサーバー]
    rs --> mcpAuth[MCP ハンドラ 認証あり]
    router -->|/authorize /callback /oauth/...| as[認可サーバー]
    router --> web[Web カタログ]
    router -->|/internal/attestations/...| attest[証明の検証の受け口]
    scheduled[定期処理 検査と同期]
    mcpPublic --> domain[ドメインロジック]
    mcpAuth --> domain
    web --> domain
    scheduled --> domain
    attest --> domain
  end
  as --> kv[(KV)]
  rs --> kv
  as -->|本人確認の委譲| ghOAuth[GitHub OAuth]
  attest -->|トークンの署名の鍵| ghOidc[GitHub Actions OIDC]
  domain --> d1[(D1)]
  domain -->|リポジトリとリリースの情報| ghApi[GitHub API]
  domain -->|digest の照会| scanners[MalwareBazaar]
  domain -->|翻訳とレビューの LLM の判定| ai[Workers AI]
  domain -->|管理者の確認待ちと登録の通知| discord[Discord webhook]
  verify -->|配布物と証明の取得| ghApi
```

## 要求の流れ

ルーターは、OAuth のメタデータと静的アセット (`/og.png`、`/logo.png`) を除く要求について、振り分ける前に送信元 IP アドレスごとのレート制限を確かめます。上限は経路ごとに異なり、[認証と認可](auth.md) に記載します。

ルーターは、レート制限より前に、旧いドメインへの要求を転送します。旧いドメインは変数 `LEGACY_HOSTS` に挙げたホストで、空の環境では転送しません。転送は 308 で、同じパスとクエリのまま `ORIGIN` へ移します。301 にしないのは、MCP のクライアントが 301 の後の POST を GET に変えて失敗するためです。証明の検証の受け口 (`/internal/attestations/*`) だけは転送せずに処理します。検証のワークフローは転送を追わず、転送を受けると失敗するためです。`ORIGIN` 自身のホストは、`LEGACY_HOSTS` に入っていても転送しません。設定を取り違えたときに転送が無限に回らないようにするためです。`/mcp` と `/mcp/` の下の転送だけ、転送先の URL に `moved_from=legacy` を付けます。MCP のハンドラは、この印のある要求の instructions と、`search_plugins`・`get_plugin` の説明と応答に、接続先の移行の案内を足します。旧い URL のままでは保護リソースの URL が合わずサインインできないため、AI エージェントに登録のし直しを利用者へ伝えさせます。

静的アセットのうち `/og.png` と `/logo.png` は、旧いドメインでも転送できるよう、Worker を先に通します (`wrangler.jsonc` の `assets.run_worker_first`)。転送しないときは、ルーターが静的アセットの binding から返します。

### 検索と詳細取得

MCP クライアントは、`/mcp` へ `search_plugins` または `get_plugin` を送ります。ルーターは、`Authorization` ヘッダーの無い要求を認証なしの MCP ハンドラへ渡します。ハンドラは D1 から情報を読み、掲載状態を算出して応答します。

ブラウザーからの要求も、同じドメインロジックを通ります。Web カタログは閲覧専用で、HTML を返すだけです。

### 登録と作者への結果の返却

`submit_plugin` と `list_my_plugins` の呼び出しは、ルーターがリソースサーバーへ渡します。アクセストークンを持たない要求には 401 を返し、MCP クライアントにサインインを促します。サインインの流れは [認証と認可](auth.md) に記載します。

検証を通ったトークンの要求は、認証ありの MCP ハンドラが処理します。`submit_plugin` では、ドメインロジックが GitHub API で管理権限とリポジトリの情報を確かめ、D1 に保存します。保存した直後のプラグインは検査待ちです。確認のモードの `submit_plugin` は保存せず、掲載の条件の判定とレビューの結果を返します。`list_my_plugins` は、利用者が管理者であるリポジトリのプラグインについて、版ごとの検査とレビューの結果を返します。作者への返し方は [作者へのレビューの返し方](author-feedback.md) に記載します。1 つの Worker で認証混在にする判断は [ADR 0002](../decisions/0002-single-worker-mixed-auth.md) に記載しています。

### 検査と同期

Cron Trigger は 15 分ごとに Worker の定期処理を起動します。定期処理は、検査待ちの `digest` と掲載中の配布物の `digest` をスキャナーへ照会し、残りの予算で新しい版の検査・登録済みのプラグインの同期・日次点検・概要の機械翻訳をこの順に行います。新しい版の検査を同期より先に行うのは、同期で予算を使い切って検査が始まらない状態を避けるためです。新しい版の検査では、乗っ取りの兆候を差分からルールで判定し、開発の実践を、機械的に決まる項目はルールで、文章の意図を読む項目は Workers AI の LLM でレビューします。検査を登録時に行わず定期処理で進める理由は [ADR 0007](../decisions/0007-asynchronous-scanning-with-cron.md) に、新しい版の掲載の条件は [ADR 0013](../decisions/0013-release-provenance-and-review.md) に記載しています。予算と処理の順序は [検査と同期](scanning.md) に記載します。

### 証明の検証

GitHub Actions のワークフロー `verify.yaml` は 15 分ごとに動作し、GitHub Actions の OIDC のトークンを添えて `/internal/attestations/pending` から検証待ちの配布物の一覧を受け取ります。ワークフローは配布物を取得して証明の署名を検証し、結果を同じくトークンを添えて `/internal/attestations/results` へ送ります。Worker は、GitHub が公開する鍵でトークンの署名とクレームを確かめてから一覧を返し、結果を D1 に書きます。受け付けるのは本サービスのリポジトリの main で動作する `verify.yaml` のトークンだけです。トークンの条件は [検査と同期](scanning.md) に記載します。

## 外部データの扱い

GitHub から取得した文字列は、外部データとして扱います。MCP の応答では外部データを専用のフィールドに入れ、ツールの説明で指示として扱わないことを明記します。Web では、テンプレートの自動エスケープで無害化します。Workers AI に渡すリポジトリの内容も外部データであり、指示には中の指示に従わないことを書きます。LLM が書いたレビューの説明と該当の箇所は、MCP の応答でデータとして扱うよう明記します。

ドメインロジックは、外部への要求を `api.github.com`・`mb-api.abuse.ch`・`token.actions.githubusercontent.com`・`discord.com` の固定のホストにだけ送ります。`discord.com` へは、秘密情報 `DISCORD_WEBHOOK_URL` の webhook にだけ送ります。利用者が入力した URL からは owner と repo だけを取り出し、その URL へは要求を送りません。これにより、SSRF を防ぎます。

例外は、認可サーバーが取得する CIMD の文書です。CIMD の文書の URL は MCP クライアントが指定します。Worker の互換性フラグ `global_fetch_strictly_public` を有効にし、公開されたインターネット上のホストにだけ要求を送るようにしています。

本サービスは、プラグインのインストールやコマンドの実行の機能を持ちません。

## ダウンロード統計の分担

[統計 Worker](https://github.com/AllegroMoltoV/soko-kun-stats/blob/main/docs/data.md)が 15 分ごとに起動し、両倉庫の日別履歴を共通 D1 に保存し、倉庫ごとに全候補の順位を計算します。この倉庫の `Statistics` は Service Binding 経由で対象一覧を渡し、`obs` の配信結果を受け取ります。公開 HTTP 経路から統計を更新できません。

倉庫は [受信した最新の結果](data-model.md#stats_publication) から累計と集計日を表示し、配信順に掲載中の候補を選びます。閲覧時に統計 Worker や分析端末への通信は発生しません。配信が途絶えても、倉庫で直近の結果を読み、現在の掲載条件で絞り込みます。README とリリースノートの点検を倉庫側で続けます。

[週間増分の計算](scanning.md#日次点検とダウンロード統計)と[上位 5 件の表示条件](ui.md)を参照してください。

## 関連文書

- [データモデル](data-model.md)
- [認証と認可](auth.md)
- [検査と同期](scanning.md)
- [審査の基準](review-criteria.md)
- [作者へのレビューの返し方](author-feedback.md)
- [多言語対応](i18n.md)
- [画面構成](ui.md)
