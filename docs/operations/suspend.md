# 掲載停止と再開

管理者がプラグインの掲載を止める手順と、止めた掲載を再開する手順です。管理画面はありません。管理用スクリプト `scripts/admin.mjs` が `wrangler d1 execute` で D1 を直接更新します。

停止すると、プラグインは Web の一覧と `search_plugins` から外れます。詳細ページと `get_plugin` は、状態と理由だけを示し、ダウンロードの案内を出しません。

## 前提

- `npm ci` で依存を導入済みであること。
- 本番の D1 を操作する場合は、`wrangler` が Cloudflare のアカウントへ認証済みであること。
- 本番の D1 を操作する場合は、`wrangler.jsonc` に `production` 環境が設定されていること。`--remote` は `--env production` を付けて `wrangler` を呼び出します。

## コマンド

| 操作 | コマンド |
| --- | --- |
| 停止 | `npm run admin -- suspend <owner/repo> "<理由>"` |
| 再開 | `npm run admin -- resume <owner/repo>` |
| 状態の確認 | `npm run admin -- show <owner/repo>` |
| 画像の非表示 | `npm run admin -- hide-images <owner/repo>` |
| 画像の再表示 | `npm run admin -- show-images <owner/repo>` |
| カテゴリの変更 | `npm run admin -- set-category <owner/repo> <category>` |
| 確認待ちの版の一覧 | `npm run admin -- pending` |
| 確認待ちの版の承認 | `npm run admin -- approve-release <owner/repo> <tag>` |
| README の照合による確認待ちの解除 | `npm run admin -- approve-readme <owner/repo>` |
| 版の停止 | `npm run admin -- suspend-release <owner/repo> <tag> "<告知の文>"` |
| 試行を使い切った証明の検証のやり直し | `npm run admin -- retry-attestations <owner/repo> <tag> [--include-failed]` |
| 試行を使い切った MalwareBazaar の照会のやり直し | `npm run admin -- retry-scans <owner/repo> <tag>` |
| すべての版の、試行を使い切った MalwareBazaar の照会のやり直し | `npm run admin -- retry-all-scans` |

いずれのコマンドも、`--remote` を付けると本番の D1 を更新します。付けない場合はローカルの D1 を更新します。`<owner/repo>` はプラグイン ID で、大文字と小文字を区別しません。

停止の理由は 1〜200 文字で、制御文字を含められません。理由は、停止中の詳細ページに公開されます。通報者の名前や非公開の調査内容を理由に書かないでください。

`show` は、`admin_suspended`・`suspended_reason`・`removed`・`images_hidden`・`last_synced_at` と、`listing_periods` の掲載の期間、`release_suspensions` の止めた版を表示します。

版やプラグインが管理者の確認待ちになると、定期処理が 15 分ほどで管理者だけが見られる Discord のチャンネルへ通知します。通知は確認待ちの理由ごとに 1 回で、プラグインの ID・タグ・理由の code・GitHub のリリースの URL だけを載せます。通知を受けたら `pending --remote` で詳細を確かめます。運営者以外の作者がプラグインを登録したときも、同じチャンネルへプラグインごとに 1 回だけ通知します。この通知は確認待ちではありません。受けたら、ADR 0019 の原則に照らした改善のうち、運営者以外の作者が来てから影響するものに着手します。定期処理の異常も同じチャンネルへ通知します。対象は、定期処理が予算切れで途中で止まった起動と、同期の成功が 0 件で失敗が 3 件以上の起動です。同じ異常の通知は 24 時間に 1 回までで、異常が続く間は 24 時間ごとに知らせ直します。受けたら、Workers のログで定期処理の report (`stoppedBy`・`synced`・`failed`) と、同期の失敗のログ (`sync failed`) を確かめます。通知の成否は、定期処理のログの `adminNotify` に出ます (`sent`・`skipped_none`・`skipped_no_url`・`skipped_budget`・`failed_<状態>`)。`failed_` が続くときは、webhook の URL が無効になっていないかを Discord で確かめ、`DISCORD_WEBHOOK_URL` を設定し直します。

`pending` は、掲載の条件を満たしていない新しい版を、理由とともに表示します。掲載中の版より前に公開された版は表示しません。承認しても掲載されないためです。管理者の確認を待つ理由は、乗っ取りの兆候に当たったファイル、開発の実践のレビューの重大な指摘とその該当の箇所、レビューの失敗です。重大な指摘には、ルールで判定した `no-security-bypass` と `no-terminal-paste` の指摘と、LLM が判定した `user-data-handling` の指摘があり、表示では区別しません。ルールの指摘の説明は `Checked by rules` で始まります。証明の検証を待っている版も、検証のワークフローが止まっていないことを確かめられるよう、待っている時間とともに表示します。`pending` の `waiting_minutes` は、版の公開からの経過時間 (分) です。新しい版の検査は通常 30 分ほどで進むため、大きく延びているときは定期処理のログ (`releasesChecked`、`releaseChecksSkipped`、`stoppedBy`) を確かめます。`attestations_exhausted` は、証明の検証が `error` のまま試行を 5 回使い切った配布物の数です。これらは検証待ちから外れ、作者には管理者の確認待ち (`attestation_retries_exhausted`) と返ります。原因 (配布物の取得の失敗、GitHub や Sigstore の障害など) を確かめてから `retry-attestations` で検証待ちに戻すと、次の `verify.yaml` の起動で検証し直します。`attestations_failed` は、証明の検証が `failed` になった配布物の数です。作者には `attestation_failed` と返ります。障害の時期と重なるなど、一時的な障害を本物の失敗と取り違えた疑いがあれば、`--include-failed` を付けて実行します。理由が `no_attestation` と `verification_failed` の配布物も検証待ちに戻します。正しい証明の無い配布物は、検証し直しても同じ結果になります。ハッシュとリポジトリ ID の不一致は戻しません。`scans_exhausted` は、MalwareBazaar の照会が `error` のまま 5 回続いた配布物の数です。作者には `scan_retries_exhausted` と返ります。この列が 1 以上の版は、旧い版 (legacy) と掲載の期間を持つ版と管理者が承認した版も表示します。掲載中だった版が照会し直しで止まった場合も含むためです。ほかの理由と同じく、掲載中の版より前に公開された版は表示しません。管理者への通知には載るため、通知にあるタグを `retry-scans` に渡すか、`retry-all-scans` で戻します。戻す手順は後述の「試行を使い切った MalwareBazaar の照会のやり直し」に記載しています。`approve-release` は、乗っ取りの兆候とレビューの指摘による確認待ちを解きます。所有者の変更による確認待ちも解きます ([ADR 0015](../decisions/0015-repository-rename-and-transfer.md))。証明・不変・配布の形の条件と、MalwareBazaar の照会の試行切れは解けません。

`pending` は、掲載中の版のうち、照合の後にリリースノートへ案内が足された版 (`notes_held` が 1) も、当たった行 (`notes_hits`) とともに表示します。この確認待ちも `approve-release` で解きます。続けて、掲載の後に既定のブランチの README へ案内が足されたプラグイン (`readme_held` が 1) を、当たった行 (`readme_hits`) とともに表示します。`readme_hits` が `{error}` のときは、README の照合に失敗しています。このプラグインはどの版も掲載しません。README を確かめ、問題が無ければ `approve-readme` で解きます。解いた時点の README が次の照合の基準になります。案内が利用者を危険にさらすものなら、解かずに作者へ連絡するか、`suspend` で停止します。照合の仕組みは [スキャンの設計](../design/scanning.md) に記載しています。

`suspend-release` は版を止め、告知の文とともに `release_suspensions` に記録します。同じ版にもう一度実行すると、告知の文を書き換えます。告知の文は公開されます。侵害が疑われるときの手順は [侵害の対応](incident-response.md) に記載します。

`hide-images` は、掲載を続けたままロゴと説明の画像だけを止めます。不適切な画像の通報を受けたときに使います。

## 停止

1. 対象のプラグインの現在の値を確認します。

   ```sh
   npm run admin -- show <owner/repo> --remote
   ```

2. 理由を添えて停止します。

   ```sh
   npm run admin -- suspend <owner/repo> "<理由>" --remote
   ```

3. 出力の `admin_suspended` が 1 であることを確認します。
4. 詳細ページ `<ORIGIN>/plugins/<owner>/<repo>` を開き、掲載停止の表示と理由を確認します。ダウンロードボタンが無いことも確認します。

停止は、Cron の同期では解除されません。同期は `admin_suspended` を変更しないためです。

## 再開

1. 管理停止を解除します。

   ```sh
   npm run admin -- resume <owner/repo> --remote
   ```

2. 出力の `admin_suspended` が 0 であることを確認します。
3. 詳細ページを開き、掲載状態を確認します。

`resume` は、管理者の停止を解いて理由を消すだけです。掲載の可否は、検査結果とマルウェアを検出した版の記録から改めて算出されます。再開後の状態は次のいずれかになります。

| 条件 | 再開後の状態 |
| --- | --- |
| GitHub でリポジトリが削除または非公開になっている | 掲載終了 |
| いずれかのリリースの配布物の検査結果が `malicious`。または、マルウェアを検出した版の記録がある。配布物がリリースから外されていても当てはまる | 停止 |
| 検査済みのリリースがある | 掲載中 |
| 上のいずれにも当てはまらない | 検査待ち |

算出の規則は [データモデル](../design/data-model.md) に記載しています。マルウェアを検出した記録による停止は `resume` では解けません。誤判定のときは、後述の「MalwareBazaar の誤判定で止まったプラグインの再開」の手順で解きます。

## 試行を使い切った MalwareBazaar の照会のやり直し

MalwareBazaar の照会は、`error` が 5 回続くと自動では照会しません。その版は `scan_retries_exhausted` で掲載を止め、管理者への通知に載ります。鍵の失効や MalwareBazaar の障害のように原因が解消したときに、管理者が照会を照会待ちに戻します。

1. `pending --remote` で、`scans_exhausted` が 1 以上の版を探します。
2. 定期処理のログと MalwareBazaar の状態で、失敗の原因が解消したことを確かめます。
3. 版の照会を照会待ちに戻します。

   ```sh
   npm run admin -- retry-scans <owner/repo> <tag> --remote
   ```

4. 出力で、`error` だった配布物の結果が `pending` に、`attempts` が 0 に戻ったことを確認します。次の定期処理で照会し直します。

MalwareBazaar の障害が続くと、その間に照会した掲載中の版が一斉に上限に達します。版ごとに戻しきれないときは、すべての版の試行切れを戻します。

```sh
npm run admin -- retry-all-scans --remote
```

どちらも、`error` で 5 回に達した照会だけを戻します。ほかのプラグインの同じタグの版は戻しません。

## MalwareBazaar の誤判定で止まったプラグインの再開

MalwareBazaar が正規の配布物をマルウェアとして返すと、その版にマルウェアを検出した記録が付き、プラグイン全体が止まります。記録は削除しません。誤判定と確かめたときは、MalwareBazaar から登録が消えたことを確かめてから、記録の理由を `malicious` から `admin` に書き換えます。誤判定の版は止めたまま、プラグイン全体の停止が解けます。掲載の条件を満たす旧い版があれば、その版がすぐに掲載に戻ります。作者が新しい版を出せば、その版が掲載されます。同じファイルを新しいタグで出し直すこともできます。

対象は不変のリリースだけです。変更できるリリース (旧い版) は、マルウェアの配布物を外したあとの配布物だけで条件を満たせてしまうため、この手順の対象にしません。作者が変更できるリリースを出し直して不変にした場合も、検出した配布物が外されていることがあります。手順 1 で `malicious` の配布物が無いときに中止するのは、このためです。

管理用スクリプトのコマンドはありません。次の SQL を `wrangler d1 execute` で流します。コマンドは 1 行で実行します。Windows では `npx` がコマンドプロンプトを通るため、改行を含む `--command` の値が渡りません。`<owner/repo>` と `<tag>` は止まった版のもの、`<R>` は手順 1 で表示される `github_release_id` です。

1. 版の配布物と記録を表示します。

   ```sh
   npx wrangler d1 execute DB --remote --env production --command "SELECT p.id, r.github_release_id, r.tag, c.immutable, a.name, a.digest, s.result, s.detail FROM releases r JOIN plugins p ON p.id = r.plugin_id LEFT JOIN release_checks c ON c.github_release_id = r.github_release_id LEFT JOIN assets a ON a.release_id = r.github_release_id LEFT JOIN scans s ON s.digest = a.digest AND s.scanner = 'malwarebazaar' WHERE (p.id = lower('<owner/repo>') OR lower(p.owner || '/' || p.repo) = lower('<owner/repo>')) AND r.tag = '<tag>'; SELECT s.tag, s.reason, s.note, s.suspended_at FROM release_suspensions s JOIN releases r ON r.github_release_id = s.github_release_id JOIN plugins p ON p.id = r.plugin_id WHERE (p.id = lower('<owner/repo>') OR lower(p.owner || '/' || p.repo) = lower('<owner/repo>')) AND r.tag = '<tag>';"
   ```

   `immutable` が 1 で、`reason` が `malicious` で、少なくとも 1 つの配布物の `result` が `malicious` であることを確かめます。`malicious` の配布物が無いときは、検出した配布物がいまの版に含まれていないため、中止します。`note` が空でないときは、管理者が先に止めた版です。停止の経緯を確かめてから進めます。出力は、対応の記録として残します。表示された `digest` で、MalwareBazaar の登録の中身を確かめ、誤判定と判断した根拠 (登録の内容、作者のリポジトリとビルドの証明) を記録します。
2. abuse.ch の問い合わせの窓口から、誤判定として登録の削除を依頼します。MalwareBazaar で、すべての `digest` の登録が消えたことを確かめます。
3. 版の照会を照会待ちに戻します。次の定期処理で照会し直します。

   ```sh
   npx wrangler d1 execute DB --remote --env production --command "UPDATE scans SET result = 'pending', attempts = 0, scanned_at = NULL, detail = NULL WHERE scanner = 'malwarebazaar' AND result = 'malicious' AND digest IN (SELECT digest FROM assets WHERE release_id = <R>) AND EXISTS (SELECT 1 FROM release_checks WHERE github_release_id = <R> AND immutable = 1); SELECT a.name, s.result FROM assets a LEFT JOIN scans s ON s.digest = a.digest AND s.scanner = 'malwarebazaar' WHERE a.release_id = <R>;"
   ```

   出力で、`malicious` だった配布物が `pending` になったことを確かめます。
4. 次の定期処理の後に手順 1 を流し、すべての配布物の `result` が `not_found` になったことを確かめます。`pending` が残っていれば、次の定期処理を待ちます。`malicious` に戻った配布物があれば、登録が残っています。手順 2 に戻ります。`error` が 5 回続いたときは、`retry-scans` で戻します。
5. 記録の理由を書き換えます。`<告知の文>` は告知ページに公開されるため、誤判定だったことを 500 文字以内で書きます。単引用符は 2 つ重ねます。シェルの引用が崩れるため、`"`・`“`・`”`・`$`・`` ` ``・`!`・`%` と改行は使いません。管理者が先に書いた告知の文があれば、その後ろに足します。条件を満たさないときは、行を変えません。

   ```sh
   npx wrangler d1 execute DB --remote --env production --command "UPDATE release_suspensions SET reason = 'admin', note = CASE WHEN note IS NULL OR note = '' THEN '<告知の文>' ELSE note || ' ' || '<告知の文>' END WHERE github_release_id = <R> AND reason = 'malicious' AND EXISTS (SELECT 1 FROM release_checks WHERE github_release_id = <R> AND immutable = 1) AND EXISTS (SELECT 1 FROM assets WHERE release_id = <R>) AND NOT EXISTS (SELECT 1 FROM assets a LEFT JOIN scans s ON s.digest = a.digest AND s.scanner = 'malwarebazaar' WHERE a.release_id = <R> AND (s.result IS NULL OR s.result <> 'not_found')); SELECT tag, reason, note, suspended_at FROM release_suspensions WHERE github_release_id = <R>;"
   ```

6. 出力の `reason` が `admin` で、`suspended_at` が元のままであることを確かめます。`malicious` のままなら、条件のどれかを満たしていません。手順 1 の表示で確かめます。
7. 告知ページで告知の文を確かめ、詳細ページでプラグインの状態と、掲載に戻った版を確かめます。ほかの版にもマルウェアを検出した記録があれば、その版にも同じ手順を行います。作者に、停止を解いたことと、新しい版を出せば掲載されることを伝えます。

照会の結果が `malicious` のまま理由を書き換えても、定期処理が理由を `malicious` に戻し、プラグインも止まったままになります。MalwareBazaar に登録が残る間は、停止を解けません。

## 通報を受けたとき

通報は、公開してよい内容を GitHub Issues で、マルウェアの疑いのような非公開の内容を GitHub の Private vulnerability reporting で受け付けます。通報を受けたら、次の順で対応します。

1. 通報の対象のプラグイン ID を特定し、`show` で現在の値を確認します。
2. 詳細ページで、掲載対象バージョン・配布物の SHA-256・検査結果を確認します。
3. 利用者への被害のおそれがある場合は、調査の前に停止します。理由には、公開してよい範囲の内容を書きます。
4. GitHub のリポジトリとリリースを確認し、通報の内容を調べます。
5. 通報が誤りと判断した場合は、再開します。
6. 調べた結果と対応を通報者へ返答します。Private vulnerability reporting で受けた通報には、同じ非公開の場で返答します。
