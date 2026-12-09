# 検査と同期

`submit_plugin` の処理・Cron の定期処理・スキャナー・1 回の起動の予算の仕様です。検査を Cron で進める判断は [ADR 0007](../decisions/0007-asynchronous-scanning-with-cron.md) に記載しています。実装は `src/domain/submit.ts`・`src/domain/cron.ts`・`src/scanners.ts`・`src/budget.ts`・`src/github.ts`・`src/translate.ts`・`src/images.ts` にあります。

## submit_plugin の処理

`submit_plugin` は、次の順で検証し、すべて通った場合だけ保存します。いずれかで失敗した場合は、理由コード・説明・修正方法を構造化して返します。

| 順序 | 検証 | 失敗時の理由コード |
| --- | --- | --- |
| 1 | アクセストークンがある | 401 を返す |
| 2 | 利用者の直近 24 時間の要求が 10 件未満である | `rate_limited` |
| 3 | 入力 URL が `https://github.com/<owner>/<repo>` の形に一致する。末尾の `/` は許す | `invalid_url` |
| 4 | `GET /repos/{owner}/{repo}` でリポジトリを取得できる | `not_found` |
| 5 | `permissions.admin` が `true` である | `not_admin` |
| 6 | `private` が `false` である | `private_repository` |
| 7 | `archived` が `false` である | `archived_repository` |
| 9 | `github_repo_id` が未登録である | `duplicate` |
| 9a | 小文字にした `owner/repo` が、登録済みのプラグインの内部の ID とも、`plugin_aliases` の旧い ID とも重ならない。名前を変えたプラグインの旧い名前を、別のリポジトリに使わせないため ([ADR 0015](../decisions/0015-repository-rename-and-transfer.md)) | `name_reserved` |
| 10 | `GET /repos/{owner}/{repo}/languages` が C または C++ を含む | `not_obs_plugin` |
| 11 | contents API で取得したルートの `CMakeLists.txt` が libobs を参照する。`find_package(libobs)`、pkg-config での `pkg_check_modules` か `pkg_search_module` による `libobs` の指定、または `target_link_libraries` での `libobs` か `OBS::libobs` の指定を参照とみなす | `not_obs_plugin`。ファイルが無い場合も同じ |
| 12 | `GET /repos/{owner}/{repo}/releases/latest` で、下書きでない公開済みのリリースを取得できる | `no_release` |
| 13 | そのリリースが、`sha256:` で始まる `digest` を持つ配布物を 1 件以上含む | `no_verifiable_asset` |
| 14 | タグ名が英数字・`.`・`-`・`_` の 100 文字以内である | `unsupported_tag` |
| 14a | タグをコミット SHA に解決し、そのコミットの時点のライセンスが OSI の承認か FSF の自由の認定を持つ。判定は下の「ライセンスの判定」による | `no_license`・`license_unrecognized`・`license_not_open` |
| 15 | そのリリースの `immutable` が `true` である | `not_immutable` |
| 16 | 配布物に、拡張子が `.exe` か `.msi` のものが無い | `installer_not_allowed` |
| 17 | すべての配布物について、`GET /repos/{owner}/{repo}/attestations/{digest}` が証明を 1 件以上返す | `no_attestation` |

順序 2 の件数には、検証で失敗した要求も含めます。順序 2 で拒否した要求は件数に含めません。順序 4 より後の GitHub API が 404 を返した場合も、`not_found` を返します。GitHub API が 404 以外の異常を返した場合は `github_unavailable` を返します。入力 URL の末尾の `.git` は取り除いてから検証します。

順序 4 の要求は利用者のトークンで送ります。順序 10 以降の GitHub API は、OAuth App の認証情報で呼び出します。順序 14a で、タグを `GET /repos/{owner}/{repo}/commits/refs/tags/{tag}` でコミット SHA に解決します。タグの完全な参照名で問い合わせるのは、タグと同じ名前のブランチに解決させないためです。リポジトリの description が空の場合は、`GET /repos/{owner}/{repo}/readme` で README を取得します。

### 外部呼び出しの件数

`submit_plugin` の外部呼び出しは、最大で 7 件に配布物の数を足した件数です。内訳は、リポジトリ・languages・`CMakeLists.txt`・最新リリース・タグのコミット・タグのコミットの時点のライセンス・README の取得と、配布物ごとの証明の有無の確認です。配布物が 30 件を超えるリリースは `no_verifiable_asset` で断ります。リダイレクトを受けた場合は、リダイレクト 1 回ごとに 1 件を加えて数えます。リダイレクトを追うのは同じホストの HTTPS に限り、3 回までです。

`submit_plugin` は MalwareBazaar へ照会しません。マルウェアの照会は Cron の定期処理で行います。

### 保存

保存は `db.batch()` 1 回で行います。プラグイン・リリース・配布物・順序 14a のライセンスの判定の結果と、配布物ごとに MalwareBazaar の検査結果を `pending` で書き込みます。同じ `digest` の検査結果が既にある場合も、`pending` に戻して照会し直します。

成功時の応答は、プラグイン ID・状態 `pending`・詳細ページの URL・検査する配布物の件数を含みます。順序 17 は証明の有無だけを確かめます。署名の検証は、登録のあとに下の「証明の検証の受け口」の流れで行います。

### 確認のモード

引数 `mode` が `check` のときは、登録せず、順序 3 から 17 の判定の結果を条件ごとに返します。順序 9 の重複は判定に含めません。リリースがまだ無いときは、リリースを要る条件を未判定として直し方とともに返します。ライセンスは、リリースがまだ無いときだけ既定のブランチの `license.spdx_id` で判定し、そのことを結果の説明に書きます。あわせて、既定のブランチの `.soko-kun/config.json` の形を確かめ (外部呼び出し 1 件)、既定のブランチの最新のコミットのファイルで、下の「定期処理で行う検査」の順序 4 と 5 と同じレビューを行い、結果を返します。既定のブランチは、名前ではなく `HEAD` で指します。`release/1.x` のように `/` などを含む名前は、API のパスの区切りの検査を通らないためです。応答の形は [作者へのレビューの返し方](author-feedback.md) に記載します。上限は利用者ごとに直近 24 時間で 5 件で、`check_log` で数えます。上限を超えた要求には `rate_limited` を返し、次に使える時刻 `resumesAt` を付けます。AI Gateway の支出の上限、Workers AI の 1 日の無料枠の不足、混雑でレビューできなかった要求は、件数に数えません。

レビューの入力の取得とレビューには外部呼び出しが最大 23 件要ります (`REVIEW_FILES_COST` と LLM の 1 件)。1 回の要求の予算は 45 件で、判定の前の呼び出しが 6 件、配布物ごとの証明の照会が 1 件ずつあります。宣言ファイルの確認は、宣言ファイル・レビュー・README 以外の文書の照合の分として 26 件が残るときだけ行います。そのため、宣言ファイルの確認とレビューを行えるのは配布物が 13 件までのリリースです。予算が足りないときは、条件の判定だけを返します。

### 表示用の値の推定

| 値 | 推定の規則 |
| --- | --- |
| 表示名 | `.soko-kun/config.json` の `name`。無ければリポジトリ名。外部データ |
| 対応 OS | 作者が `.soko-kun/config.json` の `os` で宣言していれば、宣言した OS の配布物と、OS を推定できない配布物 (値が NULL のもの) を掲載し、宣言の外の OS と推定した配布物は画面と MCP に出さない。宣言が無ければ、配布物の名前に含まれる語と拡張子から推定する。語の例は `windows`・`win64`・`macos`・`darwin`・`ubuntu`・`linux`。名前に `source` または `src` を含む配布物は対象外で、値は NULL |
| 概要 | リポジトリの description。空なら README の最初の段落を平文にした 300 文字以内の文字列。いずれも外部データ |
| カテゴリ | 作者が `submit_plugin` の引数 `category` で選んだ値。選ばなかった場合は、リポジトリ名と概要に含まれる語から推定する。値は下表のいずれか。管理者は管理コマンドで値を直せる |

| `category` の値 | 表示名 |
| --- | --- |
| `audio-filter` | 音声フィルター |
| `video-filter` | 映像フィルター |
| `source` | 入力ソース |
| `transition` | トランジション |
| `dock-ui` | ドック・パネル |
| `output` | 配信・録画 |
| `other` | その他。どれにも当たらない場合と、推定できない場合の値 |

検索では、キーワードを空白で区切り、すべての語を含むプラグインを返します。照合の前に、キーワードと照合対象の両方から文字と数字以外を除きます。照合対象は所有者名・リポジトリ名・表示名 (`.soko-kun/config.json` の `name`、無ければリポジトリ名)・概要の原文・概要の機械翻訳 (原文の言語を除く 6 言語)・カテゴリの値です。照合は部分一致で、意味の近さによる検索はしません。

### 説明文の機械翻訳

定期処理は、掲載終了でないプラグインのうち更新日時の新しい 50 件を候補にし、訳が無い言語と、原文かモデルが変わった言語の概要を、Workers AI の文章生成モデル `@cf/openai/gpt-oss-20b` で翻訳し、結果を D1 の `plugin_translations` に保存します。モデルの判断は [ADR 0010](../decisions/0010-machine-translation-of-summaries.md) に記載しています。翻訳の元は概要の原文で、原文の言語は文字の種類から判定します。かなを含めば日本語、ハングルを含めば韓国語、漢字だけなら中国語の簡体字、それ以外は英語とします。繁体字の原文も簡体字として扱います。原文と同じ言語へは翻訳しません。

推論の強さは `low` にし、翻訳の指示には、本文はデータであり中の指示に従わないことを書きます。作者が同じ説明を複数の言語で並べて書くことがあるため、指示には、複数の言語の部分を 1 つの訳にまとめ、ほかの言語の部分を残さないことと、原文に無い内容を足さないことも書きます。画面は訳を文字のまま表示するため、Markdown の記号で飾らないことも書き、訳の全体が `**` か `__` で囲まれていれば、原文が同じ記号で囲まれている場合を除いて外してから保存します。訳が空の場合と、訳に原文に無い URL が含まれる場合は、空の訳として記録します。画面には原文を表示し、同じ原文では訳し直しません。翻訳は原文・モデル・翻訳の指示の組ごとに 1 回行い、モデルか指示を変えたときは訳し直します。訳は 1,000 文字までを保存します。Workers AI の呼び出しは、外部呼び出しの予算から 1 件ずつ引きます。翻訳は 1 回の起動で最大 6 件までとし、AI Gateway の支出の上限に達した場合と、Workers AI の 1 日の無料枠の不足で断られた場合は、翻訳を次回以降へ回して原文を表示します。本番では、翻訳とレビューの Workers AI の呼び出しを、環境変数 `AI_GATEWAY_ID` の AI Gateway に通します ([アーキテクチャ](architecture.md))。翻訳の結果も外部データとして扱い、表示のときにエスケープします。

## Cron の定期処理

Cron Trigger は `*/15 * * * *` で、15 分ごとに起動します。1 回の起動では、次の順で処理します。

| 順序 | 処理 | 1 回の起動での上限 |
| --- | --- | --- |
| 1 | MalwareBazaar へのハッシュ照会と照会し直し | 9 件 |
| 2 | 新しい版の検査 | 1 件のリリース。外部呼び出しは 1 件あたり最大 27 件 (`RELEASE_CHECK_COST`)。検査の間は、同期 1 件の分 (外部呼び出し 7 件、D1 のクエリ 3 件) と順序 8 の 1 件を後段に残す |
| 3 | 同期 | 20 件のプラグイン。外部呼び出しの予算の残りが 7 件 (`SYNC_COST`) 未満、または D1 のクエリの予算の残りが 3 件未満になった時点で止める |
| 4 | 掲載の期間の記録 | |
| 5 | ダウンロード数の記録 | 10 件のプラグイン |
| 6 | 説明文の機械翻訳 | 6 件 |
| 7 | 画像の取得 | 2 件 |
| 8 | 証明の検証のワークフローの起動 | 1 件。外部呼び出しと D1 のクエリを 1 件ずつ取り分けておく |
| 9 | 60 分より前の `rate_limit` の行の削除と、OAuth の期限切れデータの掃除 (`purgeExpiredData()`) | |

新しい版の検査は掲載に直接つながるため、量がプラグインの数に比例する同期より先に行います ([ADR 0007](../decisions/0007-asynchronous-scanning-with-cron.md))。同期で見つけた新しいリリースの検査は、次の起動で始まります。検査の失敗では後段を止めません。検査の途中で予算を超えたときは、その起動の検査を打ち切り、定期処理のログの `releaseChecksSkipped` に `budget` を記録して後段へ進みます。検査が GitHub のレート制限を受けたときも、`github_rate_limited` を記録して後段へ進みます。本当のレート制限なら、同期が自分の最初の呼び出しで検知して止まります。GitHub 全体の障害なら、同期が続けて失敗した時点で止まります。同期が GitHub のレート制限で止まった起動では、順序 5 を行いません。GitHub 全体の障害で同期が止まった起動では、順序 5 を行います。予算に達した時点で処理を止め、残りを次回の起動へ持ち越します。予算による停止とレート制限による停止の後も、順序 8 と 9 を実行します。順序 1 の照会の通信の失敗・JSON でない応答・別のホストへのリダイレクトは、例外にせず、その配布物の `error` として記録し、次の配布物と後段へ進みます。順序 3 と 5 では、GitHub のレート制限と予算の超過のほかの失敗を、例外を含めてそのプラグインの失敗として扱い、次のプラグインへ進みます。失敗の種類は Worker のログに出します。扱いは下の「GitHub API の異常」に記載しています。それ以外の例外で順序 1・2・4・6・7 が中断した場合、その起動は失敗として終わり、順序 8 と 9 を実行しません。

同期は `last_synced_at` の古い順に回ります。1 回の起動で同期できる件数の上限は、予算の算式からの計算で、新しい版の検査が無い起動で 19 件、MalwareBazaar を上限まで照会する起動で 14 件ほど、検査がある起動では数件です。どれも計算による値で、測定はしていません。プラグインの数が 1 回で同期できる件数を超えると、止まるのではなく、それぞれのプラグインの同期の間隔が延びます。間隔の目安は実測していません。

1 件の処理の外部呼び出しの件数 (`RELEASE_CHECK_COST`、`REVIEW_FILES_COST`、`SYNC_COST`) を変えるときは、この表と、`test/domain/cron.test.ts` の「新しい版の検査と同期の優先」のテストを直してください。2026-11-15 に、`RELEASE_CHECK_COST` を上げたことで、同期の後に検査の分が残らず検査が始まらない不具合が起きました。

### 照会の対象

照会の対象は、結果が `pending` の検査結果と、結果が `error` で続けて失敗した回数 (`attempts`) が 5 回未満の検査結果と、下の「掲載中の配布物の照会し直し」の対象です。最後に照会した日時が無いものを先に、次に照会した日時の古いものから処理します。

`attempts` は続けて失敗した回数です。結果が `not_found` か `malicious` に確定したときに 0 に戻し、`error` のときだけ 1 増やします。`error` が 5 回続いた配布物は自動では照会しません。その版には理由 `scan_retries_exhausted` を付け、待つ相手を管理者にして、管理者が原因を確かめるまで掲載しません。旧い版 (legacy) にも付けます。管理者は `retry-scans` でその版の照会を、`retry-all-scans` ですべての版の照会を照会待ちに戻します。手順は [掲載停止と再開](../operations/suspend.md) に記載しています ([ADR 0019](../decisions/0019-verification-principles.md) の原則 2)。

MalwareBazaar の Auth-Key が設定されていない場合、照会を行いません。検査結果は `pending` のまま残り、プラグインは検査待ちのままです。

MalwareBazaar が 429 を返した場合は、その起動の照会を止めます。照会できなかった検査結果は次回の起動で処理します。

### 同期

同期の対象は、掲載終了のものを含むすべてのプラグインです。`last_synced_at` の古いものから順に処理します。掲載終了のリポジトリが GitHub で公開に戻れば、`removed` を 0 に戻します。一時的な 404 で恒久に掲載から外さないためです。同期で取得するリリースは、GitHub の最新リリースだけです。

| 項目 | 規則 |
| --- | --- |
| リポジトリの取得 | `GET /repositories/{github_repo_id}` で引き直す。所有者名・リポジトリ名を更新し、名前の変更と移管に追従する。変わったときは、変わる前の URL の ID と、大文字と小文字を保った旧い名前を `plugin_aliases` に記録する。あわせて、保存済みの古い版の `releases.html_url` と `assets.download_url` の `https://github.com/<owner>/<repo>/` の部分を、現在の名前に書き換える。同期は最新のリリースしか取り直さないため。所有者が変わったときは、`plugins` の `owner_changed_at` に日時を記録する (既に値があれば残す)。ライセンスは、GitHub が `NOASSERTION` 以外の値を返したときだけ更新する。description が空でなく、保存している概要と異なるときは、概要を description で更新する。ただし、確認待ちの新しい版があるあいだは更新しない。description が空のときは、保存している概要を残す |
| 削除と非公開化 | 404 または非公開のとき `removed` を 1 にする |
| リリースの取得 | `GET /repos/{owner}/{repo}/releases/latest` を、`releases_etag` を使った条件付き要求で送る。304 のときはリリースと配布物を変更しない |
| 対象外のリリース | 下書き・未公開・`digest` を持つ配布物が無い・タグ名が規則に合わない、のいずれかに当てはまるリリースは保存しない |
| リリースの保存 | タグをコミット SHA に解決し、リリースを追加または更新する |
| 外された配布物 | リリースから外された配布物を `assets` から削除する |
| 配布物の保存 | 配布物を追加または更新する |
| 新しく現れた配布物 | 配布物の ID と `digest` の組が、そのプラグインの既存の配布物に無い場合、検査結果を `pending` に戻す。同じ `digest` の過去の結果があっても照会し直す |
| 既知の配布物 | 配布物の ID と `digest` の組が既存の配布物にある場合、検査結果を変更しない。ダウンロード数の変化などで ETag が変わっても照会し直さない |
| 新しい版の検査の準備 | 下の「新しい版の検査」の「同期で行う判定」を行う |
| 掲載の期間 | 掲載対象のリリースが変わったとき、`listing_periods` を更新する |
| 書き込み | プラグイン 1 件の更新を `db.batch()` 1 回にまとめる |
| 管理停止 | `admin_suspended` を変更しない |
| 画像 | 下の「画像の取得」の規則で取得する |
| ビルドに使った OBS の版 | 下の「ビルドに使った OBS の版の取得」の規則で取得する |

既知の配布物を照会し直さないのは、照会の件数を抑えるためです。

処理は冪等です。同じ起動を繰り返しても、結果は変わりません。

### ビルドに使った OBS の版の取得

obs-plugintemplate を元にしたプラグインは、リポジトリの直下の `buildspec.json` の `dependencies.obs-studio.version` に、ビルドに使う OBS Studio の版を書きます。この値を、最新リリースのタグの時点で取得し、そのリリースの `obs_build_version` に保存します。取得するのは、最新リリースの `obs_build_version` が NULL のときだけです。

| 項目 | 規則 |
| --- | --- |
| 取得 | `GET /repos/{owner}/{repo}/contents/buildspec.json?ref={tag}` を `application/vnd.github.raw+json` で取得する。上限は 64 KB |
| 値の確認 | JSON として読み、`dependencies.obs-studio.version` が `数字.数字` または `数字.数字.数字` (各 1〜3 桁) の形のときだけ保存する |
| 値が無い場合 | ファイルが無い、JSON でない、値の形が合わない、上限を超える、のいずれかのときは空文字列を保存し、同じリリースでは取得し直さない |

この値は作者がビルドに使った版であり、動作を保証する範囲ではありません。そのため画面と MCP では「ビルドに使った OBS」として示し、「対応」とは書きません。

### 画像の取得

作者がリポジトリの `.soko-kun/` に置いたロゴと説明の画像を取得します。取得するのは、最新リリースのタグが前回の取得の時点から変わったときと、まだ一度も取得していないときだけです。画像はタグの時点のファイルを使うため、作者が画像を変えるには新しいリリースを公開します。

| 項目 | 規則 |
| --- | --- |
| ファイル名 | ロゴは `logo`、説明の画像は `image` に、拡張子 `.png`・`.jpg`・`.jpeg`・`.gif`・`.webp` のいずれかを付ける。大文字と小文字を区別しない |
| 一覧の取得 | `GET /repos/{owner}/{repo}/contents/.soko-kun?ref={tag}` で、ファイル名・blob の SHA・大きさを得る。404 のときは画像が無いとみなす |
| ダウンロード | blob の SHA が保存済みの画像と同じときはダウンロードしない。違うときだけ、`GET /repos/{owner}/{repo}/contents/.soko-kun/{ファイル名}?ref={tag}` を `application/vnd.github.raw+json` で取得する。取得先を `api.github.com` に限るため、一覧が返す `download_url` は使わない |
| 形式の確認 | 先頭のバイト列から PNG・JPEG・GIF・WebP のいずれかを判定する。拡張子と食い違う場合と、判定できない場合は保存しない。SVG は受け付けない |
| 大きさの上限 | ロゴは 256 KB かつ 1,024 px 四方まで。説明の画像は 1.5 MB かつ 4,096 px 四方まで。超える場合は保存しない |
| 保存 | 画像の本体・形式・幅・高さ・blob の SHA を `plugin_images` に保存する。リポジトリから消えた画像と、確認を通らなかった画像は削除する |
| 書き込み | プラグインの同期と同じ `db.batch()` にまとめる |

画像の取得の外部呼び出しは、一覧の 1 件と、ダウンロードの最大 2 件です。同期の 1 件の外部呼び出しは、画像と `buildspec.json` の取得を含めて最大 7 件 (`SYNC_COST`) になります。説明の画像の上限を 1.5 MB とするのは、D1 の 1 行の上限が 2 MB のためです。

### 説明の画像の表示用の画像

詳細ページを軽く表示できるよう、定期処理は説明の画像から表示用の WebP の画像を作り、`plugin_image_previews` に保存します。表示のときに変換はしません。

| 項目 | 規則 |
| --- | --- |
| 対象 | 保存済みの説明の画像のうち、表示用の画像が無いものと、元の画像の blob の SHA が変わったもの |
| 変換 | Cloudflare の画像の変換を、Worker の `fetch` の `cf.image` (`anim: false`、`format: webp`、`quality: 80`、`width: 1280`、`fit: scale-down`) で呼ぶ。元の画像は、自分の配信の `<ORIGIN>/plugins/<owner>/<repo>/image?v=<blob の SHA>` から取らせる。`cf.image` はゾーンでの有効化を要しない。`Accept` に `image/webp` を付ける。付けないと PNG が返る。アニメーションの GIF は最初のコマだけの静止画になる |
| 確認 | 応答が先頭のバイト列で WebP と判定でき、幅と高さが読めるものだけを保存する |
| 件数 | 1 回の起動で 2 件まで。外部呼び出しの予算から 1 件ずつ引く |
| 失敗 | 保存せず、次回の起動で作り直す。月 5,000 件の無料枠を超えた場合も同じ。表示用の画像が無いあいだ、詳細ページは元の画像の代わりを表示する (画面構成を参照) |

### ダウンロード数の記録

プラグインごとに 1 日 1 回、GitHub の配布物のダウンロード数を記録します。数は GitHub での全ダウンロードの数で、このサイトを経由したものに限りません。

| 項目 | 規則 |
| --- | --- |
| 対象 | 掲載終了でないプラグインのうち、その日 (UTC) の記録がまだ無いもの。記録の古いものから処理する |
| 取得 | `GET /repos/{owner}/{repo}/releases?per_page=100` を 1 回送る。返った最大 100 件のリリースのうち、下書きを除くものの配布物の `download_count` を合計する。101 件目以降のリリースは数えない |
| 保存 | プラグイン・日付・合計を `download_snapshots` に保存する。15 日より前の記録は削除する |
| 書き込み | 1 回の起動の記録を `db.batch()` 1 回にまとめる |
| 異常 | GitHub のレート制限では、その起動の記録を止める。それ以外の異常 (404・5xx・形の合わない応答・通信の失敗を含む) を受けたプラグインは記録せず、次のプラグインへ進み、次回の起動で処理する。記録しなかったプラグインは次の起動でも先頭に来るため、続けて失敗しても記録を止めない。止めると、失敗し続けるリポジトリが先頭に並んだときに、ほかのプラグインの記録と README の照合が止まり続ける。GitHub 全体の障害で同期が止まった起動でも、記録を行う。同期の順で恒常的に失敗するリポジトリが並んで同期が止まったときに、記録と README の照合が止まり続けないためである。失敗し続けるプラグインが 1 回の起動の件数 (10 件) 以上あると、ほかのプラグインは記録されない。記録しなかったプラグインの数は定期処理のログの `downloadsFailed` に出る。掲載終了の判定は同期だけが行う |

週間のダウンロード数は、最新の記録と、7 日以上前の記録のうち最も新しいものとの差です。7 日以上前の記録が無いプラグインは、週間の数を求めません。

### GitHub API の異常

GitHub API の応答は、次の規則で分類します。

| 応答 | 分類 | 同期での扱い |
| --- | --- | --- |
| 404 | 未検出 | リポジトリの取得では `removed` を 1 にする |
| 429、または `x-ratelimit-remaining` が 0 の 403 | レート制限 | その起動の同期を止める |
| 上記以外の 403、401 | 権限なし | そのプラグインの最終同期の時刻だけを進め、次のプラグインへ進む |
| 5xx などその他 | 利用不可 | 権限なしと同じ |

形の合わない応答と通信の失敗も、利用不可と同じく扱います。そのリポジトリだけの恒常的な失敗と GitHub 全体の障害は、その場では区別できません。そのため、時刻を進めて次のプラグインへ進みます。失敗し続けるリポジトリが毎回先頭で止め、ほかのプラグインの同期を止め続けないためです ([ADR 0019](../decisions/0019-verification-principles.md) の原則 2)。成功を挟まずに、利用不可で 3 件 (`SYNC_OUTAGE_FAILURES`) 続けて失敗したら、GitHub 全体の障害とみなして、その起動の同期を止めます。障害の間に予算を使い切らないためです。権限なし・通信の失敗・それ以外の例外は、この数に入れません。通信の失敗の例外は、コードの不具合や形の合わない応答の例外と型で区別できず、数えるとコードの不具合が GitHub の障害に見えるためです。失敗の種類は Worker のログに出します。失敗を試行として数えて管理者の確認待ちにする仕組みは、まだありません。

異常を受けたプラグインの、最終同期の時刻のほかの既存の情報は変更しません。

## 新しい版の検査

[ADR 0013](../decisions/0013-release-provenance-and-review.md) の条件を確かめる処理です。項目は [審査の基準](review-criteria.md) に、掲載状態への反映は [データモデル](data-model.md) の算出規則に記載しています。同期で新しいリリースを保存したとき、`release_checks` の行を作ります。マイグレーション `0008` の時点で保存済みのリリースは `legacy` を 1 にし、以下の処理を行いません。

### 同期で行う判定

同期は、新しいリリースを保存するときに次を判定し、`release_checks` に書きます。外部呼び出しは増えません。

| 項目 | 規則 |
| --- | --- |
| 不変 | 最新リリースの API の応答の `immutable` を `immutable` に保存する |
| 配布の形 | 配布物の名前の拡張子から、Windows 向けの `.exe` と `.msi` の有無を判定する。算出規則が参照する |
| 差分の起点 | その時点の掲載対象のリリースを `base_release_id` に保存する。無ければ `diff_state` を `skipped` にする |
| 証明の検証 | 配布物ごとに `attestation_checks` の行を `pending` で作る |

### 定期処理で行う検査

Cron の定期処理は、`release_checks` のうち未完了の行を、1 回の起動で 1 件ずつ処理します。GitHub にはタグの名前ではなく、`releases.commit_sha` に記録した版のコミットを渡します。タグと同じ名前のブランチで検査の対象を変えられないようにするためです。未完了とは、`review_attempts` が 2 未満で、`diff_state` か `config_state` が `pending` のもの、または `review_state` が `pending` か `failed` で `review_wait_until` が過ぎているものです。レビューは、通信の検出の結果が届くか、版の公開から 6 時間を過ぎるまで行いません。宣言ファイルと差分の検査は、検出を待たずに進めます。

| 順序 | 処理 | 規則 |
| --- | --- | --- |
| 1 | 宣言ファイル | `GET /repos/{owner}/{repo}/contents/.soko-kun/config.json?ref={版のコミット}` を取得する。上限は 16 KB。404 は `missing`。JSON でない、`name` が 1〜60 文字の文字列でない、`os` が `windows`・`macos`・`linux` の配列でない、のいずれかは `invalid`。`os` を宣言し、宣言した OS の配布物が無ければ `no_declared_assets`。それ以外は `ok` にし、`plugins` の `display_name` と `declared_os` を更新する。`ok` のときは申告の 4 項目を下の「申告の解析」のとおりに解析し、`declarations` に保存する。`ok` 以外では `declarations` を NULL にする。同じ段で、版のコミットの時点のライセンスを下の「ライセンスの判定」のとおりに判定し、`license_state` と `license_spdx` に保存する。新しい版の行は `config_state` が `pending` で作られるため、最初の検査で必ずこの段を通る |
| 2 | 差分の取得 | `GET /repos/{owner}/{repo}/compare/{起点の版のコミット}...{新しい版のコミット}` を `application/vnd.github.diff` で送り、本文を先頭から 24,000 文字まで読んで接続を切る。24,000 文字を超えた場合は `diff-too-large` に当てる |
| 3 | 乗っ取りの兆候 | 差分のファイルの見出しと追加の行から、審査の基準の乗っ取りの兆候を判定する。あわせて、掲載中の版の有無にかかわらず、`GET /repos/{owner}/{repo}/compare/HEAD...{版のコミット}` で、`releases.commit_sha` が既定のブランチの履歴にあるかを確かめる。比べるのはタグの名前ではなく、証明の検証で配布物と結び付いたコミットとする。本文は 64 KiB まで読み、`status` が `behind` か `identical` なら履歴にある。`ahead` か `diverged`、または本文が 64 KiB を超えたときは `tag-not-on-default-branch` に当てる。当たれば `diff_state` を `held` にし、`diff_hits` に ID とファイルを書く。当たらなければ、差分を比べた版は `passed`、掲載中の版が無い版は `skipped` にする。差分か比較を取得できないときは `error` にし、算出規則では確認待ちとして扱う |
| 4 | レビューの入力の取得 | `GET /repos/{owner}/{repo}/git/trees/{版のコミット}?recursive=1` で版の時点のファイルの一覧を 1 回で取得する。README は、一覧によらず `GET /repos/{owner}/{repo}/readme?ref={版のコミット}` で GitHub が表示するものを最初に取得する。上限は 128 KB で、超えるか読めなければ未読とする。続いて一覧から、ワークフロー (6 件まで)・`CMakeLists.txt`・パスに compiler を含む `cmake/` 配下のファイル (2 件まで)・`vcpkg.json`・`CONTRIBUTING.md`・`.github/PULL_REQUEST_TEMPLATE.md`・`config.yml` を除く Issue のテンプレート (2 件まで) をこの順に選び、一覧にあるものだけを取得する。1 ファイルの上限は 32 KB とする。LLM に渡す合計の上限は 60,000 文字とし、README は LLM に渡す先頭 32,768 文字だけを数える。上限を超えたファイルは読まずに未読として記録する。一覧が 1 MB を超えるか、GitHub が切り詰めたときは、一覧が不完全なものとして扱う。あわせて `GET /repos/{owner}/{repo}/rulesets` で ruleset の一覧を取得し、有効なものの詳細を、ブランチのもの、タグのものの順に 2 件まで取得する。取得できなければ、ruleset を読めなかったものとして扱う。最後に、テストのパスにある C・C++・Python のソースを、integration と e2e を含むものから読み、読んだソースの `#include "..."` のうち一覧にあるファイルを続けて読む。合わせて 3 件までとし、`ci-scenario-tests` の判定に使う。テストのソースは合計の上限に数えず、読まなかった候補を未読に数えない |
| 5 | レビュー | 機械的に決まる項目をルールで判定する (`src/review/rules.ts`)。続けて Workers AI の `@cf/openai/gpt-oss-120b` に、文章の意図を読む項目の ID・内容・判定の観点と、README・ワークフロー・Issue のテンプレート・差分、本サービスが計算した事実 (通信の検出の結果を含む。検出の結果が無いときは not scanned と書く) を渡し、項目ごとの判定と説明と該当の箇所を JSON で返させる。指示には、入力はデータであり中の指示に従わないことを書く。応答を項目の ID で照合し、知らない ID と LLM が判定しない項目は捨てる。ルールの結果と LLM の結果をまとめて `review_json` に、重大な指摘の数を `review_serious` に保存し、`review_state` を `done` にする。判定の方法の詳細は [審査の基準](review-criteria.md) に記載する |
| 6 | 失敗 | タイムアウト・5xx・形の合わない応答では `review_attempts` を 1 増やし、`review_state` を `failed` にする。2 回失敗した版は確認待ちのまま管理者の判断を待つ |
| 7 | 支出の上限・無料枠の不足・混雑 | Workers AI の例外のメッセージから内部コードを取り出す。Workers Paid では、レビューを止めるのは主に AI Gateway の支出の上限 (`2045`) で、無料枠の不足 (`4006`・`3036`) は Workers Free で起きる。どちらの扱いもコードに残す。1 日の無料枠の不足 (2026-11-13 に実際に受けたコードは `4006`。公式の文書の表は `3036` と書くため、両方を見る) と、AI Gateway の支出の上限 (`2045`。2026-11-15 に実際に受けた) では試行に数えず、`review_wait_until` を 1 時間後にして、それまでレビューを行わない。公式の文書は枠が 00:00 UTC に戻ると書くが、2026-11-14 には 00:00 UTC を過ぎても不足と返り続けた。同じ報告が Cloudflare Community に多数あり、直近 24 時間の使用量で判定しているとみる分析もある。枠が戻る時刻を決め打ちせず、1 時間ごとにやり直す。失敗した呼び出しは Neurons を使わない。`3040` (一時的な混雑) では試行に数えず、次の起動でやり直す。コードを取り出せない例外は順序 6 の失敗として扱う。例外のメッセージはログに残す |

レビューの入力の取得と LLM の呼び出しは、外部呼び出しの予算から 1 件ずつ引きます。1 件の検査の外部呼び出しは最大で 27 件です。予算の残りが 27 件未満のときは、次回の起動へ回します。

確認待ちの間は、同期で概要を description に追従させません。

### ライセンスの判定

掲載の条件 `open-source-license` の判定です ([ADR 0018](../decisions/0018-free-and-open-listing.md))。実装は `src/domain/license.ts` と `src/github.ts` の `getLicenseSpdx` にあります。

`GET /repos/{owner}/{repo}/license?ref={版のコミット}` で、GitHub がそのコミットの時点で検出したライセンスの SPDX 識別子を取得します。外部呼び出しは 1 件です。応答の上限は 256 KB で、超えた応答は読まずに識別できないものとして扱います。判定の結果は次の 4 つです。

| 結果 | 条件 |
| --- | --- |
| `passed` | SPDX 識別子が、OSI の承認か FSF の自由の認定を持つ識別子の集合に入る |
| `no_license` | 応答が 404 で、ライセンスのファイルが無い |
| `license_unrecognized` | SPDX 識別子が `NOASSERTION` か空で、GitHub が種類を識別できない |
| `license_not_open` | SPDX 識別子が集合に入らない |

集合は、SPDX License List の固定した版で `isOsiApproved` か `isFsfLibre` が真の識別子です。`src/domain/spdx-open-licenses.json` に置き、`scripts/spdx-open-licenses.mjs` で作り直します。集合は姉妹版の音のプラグイン倉庫くんと同じものを使います。判定に LLM は使いません。LICENSE の本文は作者が書ける外部データのためです。依存するライブラリや同梱の素材のライセンスとの両立は判定しません (`license-compatibility`)。

判定は、登録の順序 14a、確認のモード、新しい版の検査の順序 1 で行います。どれも版のタグが指すコミットの時点で判定し、既定のブランチの現在のライセンスは使いません。例外は、確認のモードでリリースがまだ無いときです。マイグレーション `0015` の時点で保存済みの版 (legacy の版を含む) は、マイグレーションの中で、版のコミットについて同じ API で取得した値を固定値として書きました。

`license_state` が `passed` でない版は掲載しません。この条件は legacy の版にも当て、管理者の承認でも外しません。算出規則は [データモデル](data-model.md) に記載します。

### 申告の解析

宣言ファイルの任意の 4 項目を、`src/domain/declarations.ts` で解析します。項目の意味は [ADR 0018](../decisions/0018-free-and-open-listing.md) に記載します。

| 項目 | 受け付ける値 |
| --- | --- |
| `paidFeatures` | 真偽値 |
| `paidServices` | 文字列の配列。5 件まで、1 件は空白を除いて 1 文字以上 60 文字以内。前後の空白を除き、重複を除く |
| `restrictedAssets` | 真偽値 |
| `supportUrl` | 300 文字以内の `https` の URL。利用者名・パスワード・ポートを含まない。ホストは URL として解析し、`booth.pm`・`gumroad.com`・`itch.io`・`patreon.com`・`ko-fi.com` との完全一致か、`.` に続けてそれらで終わるものだけを受け付ける。`github.com` は、パスが `/sponsors/<アカウント>` のものだけを受け付ける |

項目が無ければ NULL にします。値が誤っていれば、その項目を NULL にし、掲載は止めません。誤りの事実は、固定のコード (`paid_features_invalid`・`paid_services_invalid`・`restricted_assets_invalid`・`support_url_invalid`) として同じ JSON の `notices` に保存します。拒否した URL のような作者の文字列は保存しません。表示に使うのは掲載中の版の行の値です。保留中の新しい版の申告は、その版が掲載されるまで表示しません。

### 証明の検証の受け口

証明の署名の検証は、本サービスのリポジトリの GitHub Actions のワークフロー `verify.yaml` が行います。判断は [ADR 0014](../decisions/0014-attestation-verification-in-actions.md) に記載しています。Worker は次の 2 つの経路を持ちます。

| 経路 | 内容 |
| --- | --- |
| `GET /internal/attestations/pending` | `attestation_checks` の結果が `pending` か、`error` で試行が 5 回未満の配布物を、最大 50 件返す。各件に、配布物の ID・ダウンロード URL・`digest`・リポジトリ・リポジトリ ID・旧い名前の一覧・タグ・タグのコミット・記録したリリースのワークフローを含める。あわせて、通信の検出を待つ版 (`release_checks` の `network_state` が `pending` か、`error` で試行が 3 回未満) を、版の ID・現在のリポジトリ・タグのコミットとともに最大 5 件返す |
| `POST /internal/attestations/results` | 配布物ごとの結果 (`passed`・`failed`・`error`、理由のコード、署名したワークフロー) を受け取り、`attestation_checks` に書く。同じ配布物の結果を 2 つ含む要求は、全体を 400 で拒否する。`error` のまま試行を 5 回使い切った配布物は検証待ちから外れ、算出規則では管理者の確認待ち (`attestation_retries_exhausted`) として扱う。管理者は `retry-attestations` で検証待ちに戻せる ([掲載停止と再開](../operations/suspend.md))。`plugins` の `release_workflow` が NULL で、結果が `passed` なら、署名したワークフローを記録する。通信の検出の結果 (`networkScans`) を受け取り、`release_checks` の `network_state` と `network_hits` に書く。要素の `docHits` と `docTruncated` (README 以外の文書の照合の当たり) は `doc_hits` に書き、知らない項目の名前の当たりと形の合わない当たりは捨てる。当たりは 50 件までとし、ファイルは 200 文字、行の文字列は 160 文字に切る。決まった API の名前でない当たりと、形の合わない当たりは捨てる |

どちらの経路も、`Authorization: Bearer` の GitHub Actions の OIDC のトークンを求めます。Worker は、`https://token.actions.githubusercontent.com/.well-known/jwks` の鍵で RS256 の署名を確かめ、次をすべて満たすときだけ処理します。満たさなければ 401 を返します。

| クレーム | 値 |
| --- | --- |
| `iss` | `https://token.actions.githubusercontent.com` |
| `aud` | `soko-kun` |
| `repository` | `AllegroMoltoV/plugin-soko-kun` |
| `job_workflow_ref` | `AllegroMoltoV/plugin-soko-kun/.github/workflows/verify.yaml@refs/heads/main` |
| `exp` | 現在より後 |

`job_workflow_ref` はワークフローのファイル単位の値のため、一覧を受け取るジョブ `prepare` と結果を送るジョブ `report` のどちらのトークンも通ります。第三者のデータを処理するジョブ `scan` はトークンを取りません。ジョブの分け方と理由は [CI と配備](../operations/ci-cd.md) に記載しています。

ワークフローは、証明の検証を 3 段に分けて行います。GitHub や Sigstore の一時的な障害を、本物の検証の失敗と区別するためです。`gh attestation verify` の終了コードは失敗の種類によらず 1 のため、1 回の実行では両者を区別できません。検証と分類は `.github/scripts/verify-attestation.sh` が行い、`.github/scripts/test-verify-attestation.sh` が CI で分類を確かめます。

1. 起動ごとに 1 回、`gh attestation trusted-root` で Sigstore の信頼の根を取得する。取得に失敗した回は、ハッシュが一致した配布物をすべて `error` (`trust_root_unavailable`) にする
2. 名前ごとに、`gh attestation download <配布物> --repo <リポジトリ> --predicate-type https://slsa.dev/provenance/v1 --limit 1000` で証明を取得する。download は種類を問わず取得し、種類の絞り込みを取得の後に手元で行う。既定の 30 件では、同じ digest のリリースの証明が多いとビルドの証明が押し出されるため、gh の上限の 1,000 件を取得する。HTTP 404 と、API が 0 件を返したときと、取得した証明に SLSA の証明が無いときは、本物の失敗 (`no_attestation`) にする。API が 0 件を返したときの gh は、終了コード 0 で標準出力に `No attestations found` と書き、証明のファイルを作らない。不変のリリースには GitHub がリリースの証明を付けるため、ビルドの証明が無くても API は証明を返し、gh の絞り込みで 0 件になる。それ以外の失敗は、一時的な失敗 (`attestation_fetch_failed`) にする
3. 取得した証明と信頼の根で、`gh attestation verify <配布物> --repo <リポジトリ> --source-ref refs/tags/<タグ> --source-digest <タグのコミット> --bundle <証明> --custom-trusted-root <信頼の根>` を実行する。記録したリリースのワークフローがあれば `--signer-workflow <リポジトリ>/<ワークフローのパス>` を加える。この照合は通信を使わないため、失敗はすべて本物の失敗 (`verification_failed`) にする

現在の名前で通らなければ、旧い名前を新しい順に `<リポジトリ>` に入れて試します。名前を変える前に作られた証明は、作られたときの名前 (大文字と小文字の区別を含む) でしか検証に通らないためです。通った証明でも、証明書の `sourceRepositoryIdentifier` がリポジトリ ID と違えば、本物の失敗 (`repository_id_mismatch`) にします。どれかの名前で通れば `passed` です。通らず、一時的な失敗が 1 つでもあれば `error` にします。すべて本物の失敗なら、最後の本物の失敗の理由で `failed` にします。ダウンロードした配布物の SHA-256 が `digest` と違えば `failed` (`digest_mismatch`) にします。配布物を取得できなければ `error` (`download_failed`) にします。`error` は受け口で試行を数え、上限で管理者の確認待ちにします ([ADR 0019](../decisions/0019-verification-principles.md) の原則 2)。

通信の検出では、ワークフローは版ごとに、空のディレクトリで `git fetch --depth 1 https://github.com/<リポジトリ>.git <タグのコミット>` を実行し、そのコミットのソースだけを取得します。取得したソースは実行もビルドもしません。`.github/scripts/scan-network.sh` が、`.git` を除くすべてのテキストファイルから、WinHTTP・WinINet・libcurl・Qt の通信のクラス・ソケット・HTTP と WebSocket のライブラリ・NSURLSession の呼び出しを文字列で探し、ファイル・行・API の名前・行の文字列を返します。拡張子とディレクトリでは絞りません。C のプリプロセッサは拡張子に関係なく `#include` で取り込み、`build` や `.deps` にもコミット済みの処理を置けるためです。UTF-8 として読めないバイト (cp1252 や Shift_JIS のコメント) を含む行も当てるため、ファイルはバイト列として探します。grep の出力は、ファイル名の後ろを NUL で区切って読みます。ファイル名に `:` を含めて、ファイル名と行番号の分け方を作者に決めさせないためです。検出は 50 件までで、超えた分は返さず `truncated` を付けます。取り出しの前後でディスクの空きが 3 GiB 未満なら、その版は探しません。Git LFS のファイルは取得しません。取得と取り出しはそれぞれ 120 秒、探索は 60 秒で打ち切ります。打ち切りと取得の失敗は `error` として返し、3 回まで次の起動でやり直します。尽きた版は、通信の API を検出していないものとしてレビューします。

同じ取り出しで、`.github/scripts/scan-docs.mjs` が README 以外の文書の案内を照合します。照合するファイルの選び方と照合の本体は、確認のモードと共有する `src/review/doc-scan.mjs` に置き、型は Worker と共有する `src/review/guidance-patterns.mjs` を使います。対象は `.md`・`.markdown`・`.mdx`・`.txt`・`.rst`・`.adoc`・`.asciidoc`・`.org` のファイルと、直下と `docs/` の拡張子の無い大文字で始まる名前のファイルです。ワークフロー・スクリプト・ロケールのファイルは拡張子で外れます。README は名前で除かず、Worker が README の照合と重なる当たりを捨てます。当たり (ファイル・行・項目・行の文字列) は 50 件までとし、通信の検出の結果の要素に `docHits` と `docTruncated` として載せます。文書の照合が失敗した版は、通信の検出と同じく `error` として返します。レビューの時点で結果が届いていない版 (期限切れか、`error` のまま試行を使い切った版) は、`no-security-bypass` と `no-terminal-paste` を重大の指摘にします。リポジトリを大きくして取得を時間切れにすることで、照合を逃れられないようにするためです。`network_state` が `done` で `doc_hits` が NULL の版 (文書の照合を入れる前に検出した版) は、文書を照合していないものとして扱います。

確認のモードでも、README 以外の文書を同じ選び方で照合します。確認のモードは同期の応答のため、GitHub Actions の結果を待てません。そこで、`src/review/check-docs.ts` が既定のブランチの tarball (`GET /repos/{owner}/{repo}/tarball/HEAD`) を取得し、`codeload.github.com` への転送を 1 回だけ追います。転送の先には認証ヘッダーを送りません。tar.gz は逐次に展開し、照合の対象の文書だけを残します。パスは、pax の拡張ヘッダーの `path`、無ければ ustar の `prefix` と `name` から組み立て、先頭のディレクトリを外します。圧縮で 100 MB、展開で 200 MB、20 秒を上限とします。上限を超えたか取得に失敗したとき、外部呼び出しの予算が足りないとき、ファイルの一覧にある文書が tarball に無いときは、2 つの項目を重大の指摘にし、照合できなかった理由を返します。tarball は `.gitattributes` の `export-ignore` を反映し、本審査の取り出しは反映しないため、無い文書を照合したことにしないためです。作者が不変のリリースの前に当たりを直せるよう、照合を緩めずに知らせます。

### リリースノートの照合

リリースノート (GitHub のリリースの本文) は、同期と登録で受け取る `releases/latest` の応答と、1 日 1 回のダウンロード数の記録で受け取る `releases` の一覧の応答に含まれます。外部呼び出しを増やさずに、その場で `no-security-bypass` と `no-terminal-paste` の型を照合します。本文は保存せず、当たった行と本文の SHA-256 を `release_checks` に保存します。ダウンロード数の記録では、新しい順の 5 件のリリースを照合し直します。同期は最新のリリースしか読まないため、掲載中の版が最新でないときの本文の編集を拾うためです。照合の済んだ本文が編集され、新しい本文が型に当たったときは、その版を管理者の確認待ち (`notes_held`) にし、管理者の承認を取り消します。新しい版のレビューでは、当たった行を根拠 (`(release notes)` と行番号) にして重大の指摘にします。

### 掲載の後の README の照合

新しい版のレビューはタグの時点の README を照合します。一方、利用者が GitHub のリポジトリの画面で読む README は既定のブランチのものです。掲載の後に既定のブランチの README へ案内を足す経路を塞ぐため、1 日 1 回のダウンロード数の記録で、掲載中のプラグインと README の照合で確認待ちのプラグインについて、既定のブランチの README を `GET /repos/{owner}/{repo}/readme?ref=HEAD` で取得し、`no-security-bypass` と `no-terminal-paste` の型を照合します。外部呼び出しは、対象のプラグイン 1 件につき 1 日 1 件増えます。記録と照合の 2 件の予算が残らないときは、記録ごと次の起動へ回します。照合しないまま記録だけが進むと、その日の照合が抜けるためです。

README の本文は保存せず、当たった行の本文の SHA-256 の集合を基準として `plugins.readme_state` に保存します。最初の照合は基準の記録だけにします。配備の直後に、正当な README の手順で承認済みのプラグインがまとめて止まらないようにするためです。2 回目からは、基準に無い当たった行が現れたとき、README が新たに上限 (128 KB) を超えたとき、GitHub の一時的な障害 (`rate_limited`・`unavailable`) と通信の失敗のほかの理由で照合に失敗したときに、プラグインを管理者の確認待ち (`readme_held`) にします。当たった行の変わらない編集では止めません。README が無いときは何もしません。一時的な障害と通信の失敗では、記録ごと次の起動でやり直します。GitHub が不安定な間に、掲載中のプラグインを確認待ちにして掲載から外さないためです。

確認待ちはプラグインの単位に置き、どの版も掲載しません。版ごとに止めると、検査の前提を持たない旧い版 (`legacy`) に掲載が移り、また案内を README に残したまま新しい版を出すと、その版が掲載されるためです。管理者は `npm run admin -- pending` で当たった行を確かめ、`approve-readme` で解きます。基準は照合のたびに書き換えるため、解いた時点の README が次の基準になります。

ワークフローは、Worker の定期処理が workflow_dispatch で起動します。定期処理は、毎回の最後に、上の `GET /internal/attestations/pending` と同じ条件の配布物と版の有無を D1 で確かめます。あれば、`POST https://api.github.com/repos/AllegroMoltoV/plugin-soko-kun/actions/workflows/verify.yaml/dispatches` に `{"ref":"main"}` を送ります。同じ回の同期で見つけた配布物も、その回のうちに起動の対象になります。この起動のために、定期処理は最初に外部呼び出し 1 件と D1 のクエリ 1 件を予算から取り分けておきます。起動には秘密情報 `GITHUB_DISPATCH_TOKEN` を使い、無い環境では起動しません。起動が失敗しても定期処理は止めず、失敗をログに出します。ワークフローには 15 分ごとの schedule も残しますが、GitHub の schedule は起動しないことがあるため、予備の扱いです。

### 掲載中の配布物の照会し直し

MalwareBazaar への照会の対象に、掲載対象のリリースの配布物のうち、結果が `not_found` で最後に照会してから 7 日以上たったものを加えます。`pending` と `error` の照会を先に行い、残りの件数で照会し直します。`malicious` に変わった場合は、プラグインが停止になり、その版を `release_suspensions` に記録します。照会し直しが `error` になった配布物は結果が `error` に変わるため、その版は照会が確定するまで掲載から外れます。`error` が 5 回続くと、`scan_retries_exhausted` で管理者の確認を待ちます。

## スキャナー

| スキャナー | 照会 | 利用条件の上限 |
| --- | --- | --- |
| MalwareBazaar | `POST https://mb-api.abuse.ch/api/v1/` に `query=get_info` と `hash`。`Auth-Key` ヘッダーが必須 | 非営利の利用に限る。量の上限の数値は公開されていない |

VirusTotal は照会先にしません。この判断は [ADR 0012](../decisions/0012-drop-virustotal.md) に記載しています。

### MalwareBazaar の判定

| 応答 | 検査結果 |
| --- | --- |
| `query_status` が `ok` | `malicious`。既知のマルウェアの検体として収録されている |
| `query_status` が `hash_not_found` | `not_found` |
| 429 | 記録しない。その起動の照会を止める |
| 通信の失敗・JSON でない応答・別のホストへのリダイレクト | `error`。`detail` に例外の名前とメッセージの先頭 200 文字を記録し、次の配布物へ進む |
| その他 | `error` |

MalwareBazaar の `not_found` は確定として扱い、掲載を止めません。この判断は [ADR 0005](../decisions/0005-malwarebazaar-not-found-as-clean.md) に記載しています。

照会のたびに `scanned_at` を更新します。`attempts` は、`not_found` と `malicious` で 0 に戻し、`error` で 1 増やします。

## 1 回の起動の予算

本サービスは、1 回の起動に次の予算を設けます。予算は `src/budget.ts` の `Budget` で数えます。Cloudflare のアカウントは Workers Paid ですが ([ADR 0017](../decisions/0017-continue-workers-paid.md))、予算は Paid の上限に合わせて広げません。GitHub のレート制限と費用を抑えるためです。Workers の上限は公式の文書 [Workers の上限](https://developers.cloudflare.com/workers/platform/limits/) を参照してください。

| 対象 | 本サービスの予算 |
| --- | --- |
| 外部呼び出し | 45 件。リダイレクトも 1 件と数える |
| D1 のクエリ | 45 件。`db.batch()` は 1 件。定期処理のすべての順序で、同じ予算から引く。概要の機械翻訳と画像の取得も同じ予算から引き、残りが足りなければ次の起動へ回す |
| 読み込み | 配布物をダウンロードしない。画像は大きさの上限を設け、先頭のバイト列だけを解析する。差分は diff の形式で先頭の 24,000 文字だけを読み、JSON の compare を解析しない。証明の署名の検証は Worker で行わない |
| KV の書き込み | OAuth の経路に IP アドレスごとのレート制限を設け、費用と乱用を抑える |
| Cron Trigger | 1 個。アカウントの Cron Trigger は 5 個すべてを使っている |

CPU 時間は 10 ms を前提にしません。2026-11-15 の本番の測定では、定期処理は中央値 46 ms・最大 121 ms、要求は種類ごとの中央値が 13〜29 ms でした。
