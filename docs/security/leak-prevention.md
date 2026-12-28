# 情報漏洩防止の全体像と責任分界

本リポジトリでは、インフラ情報・認証情報・シークレットが意図せず公開されることを防ぐため、以下の多層防御を構築しています。

## 1. コミット前検知（ローカル防御層）

開発者および AI エージェントのローカル環境でのコミットを防ぐ第一の防御層です。

- **仕組み**: Husky の `pre-commit` フック (`.husky/pre-commit`) により `pre-commit run` を呼び出し、`.pre-commit-config.yaml` で定義された `gitleaks`、`trufflehog`、`detect-private-key`、`detect-aws-credentials`、`actionlint`、および `bandit` (Python スクリプト用) などを包括的に実行します。また、追加の多層防御として `secretlint` および `lint-staged` を導入し、コミット直前にステージされた全ファイルに対してシークレット検査を実行します。対象ファイルを限定することでフックの実行時間を短縮し、開発者が処理の重さを理由に `--no-verify` でセキュリティチェックごとバイパスしてしまうリスクを低減しつつ、漏洩防止のカバレッジをさらに強化しています。
  - `gitleaks` は `.gitleaks.toml` の拡張設定により、シークレットだけでなく個人情報（PII: 運用者やテストユーザーのメールアドレス等）のコミットも検知・ブロックします。ただし `pii-email` ルールには以下の検知範囲の限界があります。
    - **許可リストの対象**: `genzouw@gmail.com`（メンテナが README/SECURITY/package.json に意図的に公開している連絡先）、CI Bot のコミッターアドレス（`github-actions[bot]@users.noreply.github.com`, `dependabot[bot]@users.noreply.github.com`）、`bun` のパッチファイルパス（`patches/@scope%2Fpkg@version.patch` 等、メールアドレスと誤認識される文字列）、および `.gitleaks.toml` 自身のコメント中で「誤って許可リスト化されてしまう例」として記載しているダミーアドレス（`xgenzouw@gmail.com`, `alice+genzouw@gmail.com`）は、完全一致の正規表現で許可リスト化されており検知対象外です。後者は `ai-context` ブランチ（Repomix によるリポジトリ全体のスナップショット）に取り込まれると `--log-opts="--all"` の全ブランチ走査で恒常的に誤検知されるため許可リスト化しています。
    - **`sourcegraph-access-token` ルールの SHA ピン除外**: gitleaks のデフォルトルール `sourcegraph-access-token` は、素の 40 桁 16 進数も検知します。GitHub Actions の SHA ピン（`uses: owner/action@<sha> # vX.Y.Z`）と pre-commit の `rev: <sha> # frozen: vX.Y.Z` は 40 桁の 16 進数なので、`ai-context` ブランチのスナップショットに収録されると、`--log-opts="--all"` の全ブランチ走査で全 PR の gitleaks が失敗していました。そのため `.gitleaks.toml` でこのルールだけに、`@` または `rev:` に続く 40 桁 16 進数とバージョンコメントが並ぶ行を除外する許可リストを足しています。バージョンコメントのない 40 桁 16 進数と `sgp_` 形式のトークンは、引き続き検知されます。
    - **検知できない場合がある値**: 難読化された値（例: 全角文字への置換、`[at]` 等への置換、Base64 エンコード）や、正規表現のパターンに一致しない特殊な形式の PII は検知できません。
    - **ドメイン部の仕様**: `pii-email` の正規表現はドメイン部に英字を 1 文字以上要求し、TLD を `[A-Za-z]{2,}` としています。この仕様から、以下は**意図的に検知対象外**です。
      - 数値のみのドメインを持つアドレス（`alice@123.456.com` など）。`bun` のパッチファイル名（`node@29.2.6.patch` 等）をメールアドレスと誤検知しないための条件であり、その帰結として数値のみのドメインも検知されません。ただしこの条件は TLD 直前のラベルだけを見るものではないため、`123.456.co.uk` のように英字ラベルを含むドメインは検知されます。
      - 非 ASCII のドメインを持つアドレス（`alice@例え.テスト` など）。文字クラスが ASCII のみで構成されているためです。なお同じドメインを Punycode（`xn--` 形式）へ変換した表記は ASCII のため検知されます。
      - TLD が 1 文字のアドレス（`alice@example.c` など）。
    - **回帰テスト**: 上記の検知・非検知の挙動は `scripts/test_gitleaks_pii_email.py` で固定しており、`.github/workflows/pre-commit.yml` の CI で `.pre-commit-config.yaml` に固定したものと同じバージョンの `gitleaks` を用いて検証されます。検証対象の文字列はリポジトリ内に完全なメールアドレスのリテラルを残さないよう、ローカル部とドメイン部を分けて保持し実行時に連結しています。`.gitleaks.toml` のルールや許可リストを変更する際は、このテストの期待値と本節の記述もあわせて更新してください。
    - **GitHub Secret Scanning との併用**: `gitleaks` は正規表現ベースの検知であり完全性を保証しないため、シークレットについては GitHub Secret Scanning（上記「マージ前の手動作業」参照）を併用し、多層防御としてください。`gitleaks` は PII 検知の**一助**であり、完全なカバレッジを保証するものではありません。
  - 加えて、`.pre-commit-config.yaml` にカスタムローカルフック (`forbid-sensitive-files`) を導入し、`.env` ファイル、各種キーファイル (`*.pem`, `*.key`)、インフラ状態ファイル (`*.tfstate`, `*.tfvars`, `*.auto.tfvars`, `*.tfvars.json`, `*.auto.tfvars.json`)、各種証明書や SSH 鍵（`*.cert`, `*.p12`, `id_rsa`等）、クラウドサービスアカウント（`*service-account*.json`）、各種クラウド構成ディレクトリ (`.aws/`, `.kube/`, `.gcp/`, `.azure/`, `.vercel/`, `.netlify/`)、パッケージマネージャー設定 (`.npmrc`, `.yarnrc*`, `.bunfig.toml`, `bunfig.toml`)、DB ダンプ (`*.db`, `*.dump`, `*.sqlite*`, `*.sql`等)、HTTP Archive (`*.har`)、作業ログ・デバッグ出力等のログファイル（`*.log`）、および AI エージェントの作業ディレクトリ (`.claude/`, `.cursor/`, `.aider*/`, `.roo/`, `.zeal/` 等) などのステージング・コミットを明示的にブロックしています。
- **設定ファイル**: `.pre-commit-config.yaml`、`.husky/pre-commit`、`.husky/pre-push`、`.lintstagedrc.json` および `.secretlintrc.json`
- **開発者の責任**: リポジトリをクローンしたのち、Python 仮想環境（例: `python3 -m venv venv && source venv/bin/activate`）を利用して `pip install -r requirements.txt` および `pre-commit install` を実行し、ローカル環境で包括的なシークレット検知が機能するようにすること。あわせて、`.husky/pre-push` は `gitleaks` コマンドを直接呼び出し、未導入の場合は push を中断するため、`brew install gitleaks` 等で `gitleaks` を導入すること。システム依存関係の競合を避けるため、仮想環境の利用を推奨します。
- **GitHub Secret Scanning と Push Protection (手動有効化の要件)**:
  本リポジトリでは、gitleaks や trufflehog に加えて、GitHub のネイティブ機能である **Secret Scanning** と **Push Protection** を多層防御の要として位置づけています。これらはコードベースの設定ファイルでは制御できず、リポジトリの設定画面から手動で有効化する必要があります。
  管理者は、リポジトリの **Settings → Security → Code security and analysis** から、以下の両方を必ず有効化してください。
  1. **Secret scanning**: 既知のシークレットプロバイダのトークン漏洩をリポジトリ履歴全体から検知します。
  2. **Push protection**: 開発者がシークレットを含むコミットを push しようとした際に、GitHub 側で push を拒否して未然に流出を防ぎます。
- **補完**:
  - `pre-commit` にて `trufflehog` フックを動作させ、シークレットのローカル環境でのコミットを防止します（正規表現ベースの `gitleaks` を補完する仕組みです）。デフォルトの `--results=verified` オプションを削除することで、無効化・ローテート済みのシークレットも含めて全てブロックし、CI のポリシー（`--only-verified` の省略）と厳密に同期しています。また CI と同様に `GoogleGeminiAPIKey` を除外し、過剰なブロックを防ぎつつ多層防御を維持しています。
  - `pre-commit` のローカルフック（`forbid-sensitive-files`）にて、`.env` ファイル、各種資格情報（`credentials`, `*.pem`, `*.tfstate`等）、API クライアント環境設定ファイル（`http-client.env.json`, `postman_environment.json`, `insomnia_*.json`）、および AI エージェントの作業履歴（`.claude/`, `.cursor/`, `.aider*` 等）が誤ってステージングされることを明示的にブロックしています。
  - カスタムの `gitleaks` ルール（`.gitleaks.toml`）を導入し、シークレットに加えて PII（個人情報: メールアドレス等）のコミットを明示的に検知・ブロックしています。既知の公開メールアドレスやダミーデータ、CI 関連メールアドレスは Allowlist で安全に除外されます。
  - `actionlint` をローカルフックとして導入し、GitHub Actions ワークフローの構文エラーや式の誤り、シェルインジェクションのリスクなどをコミット前に検出して未然に防ぎます（`pull_request_target` の使用禁止は、ローカルフック `forbid-pull-request-target` および CI の `zizmor.yml` が担当します）。
  - さらに `zizmor` (`zizmor-pre-commit`) をローカルフックとして導入し、GitHub Actions ワークフロー・`.github/dependabot.yml`・`action.yml` の高度なセキュリティミス（`permissions` 過剰、template injection、依存更新ポリシーの不備等）をコミット前に検出します（`known-vulnerable-actions` 等の GitHub API を要するオンライン監査はローカルでは実行されず、CI の `zizmor.yml` が SARIF で補完します）。CI とローカルの監査ルール設定は `.github/zizmor.yml` に一元化しています。
  - `.github/dependabot.yml` の全エコシステムに `cooldown.default-days: 7` を設定し、侵害されたリリースが自動マージされる窓を狭めています（GitHub 既定の 3 日から引き上げ。セキュリティ更新は cooldown の対象外で即時適用されます）。
  - `pre-push` フック (`.husky/pre-push`) にて、`git commit --no-verify` でローカルのコミット前検知をバイパスされた場合でも、プッシュ前に Git が渡す参照からプッシュ対象のコミット範囲を求め、`gitleaks git --log-opts` で送信されるコミットそのものを検査し（新規ブランチなどリモート側の基準が使えない場合は、ローカルの古いリモート追跡参照に依存しないよう先端から履歴全体を検査し）、二重の防御網として機能させています（作業ツリーやステージ済み差分は検査対象ではありません）。
  - `.gitignore` にて各種シークレットファイルや AI エージェントの作業履歴を除外し、事故を根本から防止。
  - `.gitattributes` にてシークレット関連ファイルの diff 出力を無効化（`-diff`）し、レビュー時の意図しない露出を防止。
  - `.vscode/settings.json` により、AI エージェント（Copilot / Cursor 等）のワークスペース走査からシークレットファイル、パッケージマネージャーの設定ファイル (`.npmrc`, `.yarnrc*`（`.yarnrc.yml` を含む）, `.bunfig.toml`, `bunfig.toml`)、各種証明書・SSH 鍵、クラウドサービスアカウント、各種クラウド構成ディレクトリや IaC 変数 (`*.tfvars`, `*.auto.tfvars`, `*.tfvars.json`, `*.auto.tfvars.json`)、およびデータベースのダンプファイル等 (`*.db`, `*.dump`, `*.bak`, `*.sqlite*`, `*.sql`)、HTTP Archive (`*.har`) を除外。

## 2. CI 検知（中央防御層）

PR や Push 時に実行される第二の防御層です。

- **仕組み**: GitHub Actions による継続的なスキャン。
  - **対象ブランチの拡張**: `pre-commit.yml`, `gitleaks.yml`, `trivy.yml`, `trufflehog.yml`, `codeql.yml`, `osv-scanner.yml`, `actionlint.yml`, `zizmor.yml`, および `dependency-review.yml` といった主要なセキュリティスキャンワークフローは、**すべてのブランチ（ワイルドカード `**` を使用）へのプルリクエスト時**に自動実行されるよう構成されています。これにより、フィーチャーブランチから作成されたプルリクエストでもシークレット漏洩や脆弱性を確実に検知・ブロックします。なお `pre-commit.yml`, `gitleaks.yml`, `trivy.yml`, `trufflehog.yml`, `codeql.yml`, `osv-scanner.yml`, `actionlint.yml`, `zizmor.yml` は `push` トリガーも併せ持ちますが、push/pull_request の同一コミットに対する二重発火を防ぐため（#447）、`push` は `main`/`master` への push 時のみ動作するよう絞っています。そのため、フィーチャーブランチでの検知は PR 作成後の `pull_request` トリガー、および前述のローカル `pre-commit` フックが担います。一方 `dependency-review.yml` は `pull_request` トリガーのみで構成されているため、検知はプルリクエスト作成後に限られます。これらの CI ワークフローは原則として `paths` フィルタを使用せず、すべてのファイル変更に対して実行されます。このうち `pre-commit.yml`, `gitleaks.yml`, `trivy.yml`, `zizmor.yml` はブランチ保護の必須ステータスチェック（`required_status_checks.contexts`）に含まれるため、`paths` フィルタで対象を絞るとスキャンが実行されず、必須チェックが `Pending` のままになるため、全変更で実行します。それ以外のワークフロー（`actionlint.yml` 等）は必須チェックには含まれていませんが、defense-in-depth（多層防御）の観点から同様に `paths` フィルタを使用しません。
  - `pre-commit.yml`: ローカルでセットアップ漏れがあった場合や意図的な `--no-verify` によるバイパスを防ぐため、CI 環境上でリポジトリ全体に対して `pre-commit` フックを強制実行します。
  - `gitleaks.yml`: プッシュ時・PR 差分およびスケジュールでリポジトリ全体の履歴をスキャン。
  - `trivy.yml`: ファイルシステムおよび依存関係のシークレット・脆弱性スキャン。
  - `actionlint.yml`: GitHub Actions ワークフローの静的解析および `shellcheck` 連携によるシェルスクリプトの脆弱性（インジェクション等）検知。
  - `zizmor.yml`: GitHub Actions ワークフローに特化したセキュリティ静的解析ツール。`actionlint` よりも踏み込んだ設定ミス（過剰な `permissions`、認証情報の永続化、信頼できない入力の利用など）を検知し、結果を SARIF 形式で GitHub Code Scanning へアップロードします（ジョブレベルで `security-events: write` を付与）。
  - `codeql.yml`: `security-extended` および `security-and-quality` クエリによる高度な脆弱性・コード品質の検知（一部のハードコードされた認証情報パターンも含む）。`javascript-typescript` に加えて `python` と `actions` を解析対象とし、リポジトリ内の補助スクリプトや GitHub Actions ワークフローの脆弱性（インジェクション等）も継続的に監査します。
  - `dependency-review.yml`: PR で新たに追加・更新される依存パッケージ（OSS）に既知の脆弱性が含まれていないかをスキャン。このワークフローはすべてのプルリクエストに対して実行されます。
  - `osv-scanner.yml`: OSS 依存パッケージの既知脆弱性（OSV データベース照合）をスキャン。「3. 定期監査と自動防御」のスケジュール実行に加え、本拡張によりプッシュ時・PR 時の CI 検知としても動作し、検出結果を SARIF 形式で GitHub Code Scanning へアップロードします（ジョブレベルで `security-events: write` を付与）。
  - `trufflehog.yml`: プッシュ時および PR 時にシークレット検証を実行し、無効化済み・ローテート済みのシークレットも含めた大部分のシークレットパターンの混入をリアルタイムにブロック（例外は後述）。`base`と`head`を両方とも省略した場合、アクション側で push は差分コミットのみ、PR はベース〜ヘッドの差分レンジのみが自動的にスキャン対象となり過去コミットの検知は保証されないため、push/PR 実行時は `base: ''` を明示しつつ `head` にコミット SHA を指定することで、毎回の CI 実行時にリポジトリ全履歴および全ファイルの包括的なシークレットスキャンを実施しています。一方 schedule/workflow_dispatch 実行時は、`head` に単一のコミット SHA を渡すと走査対象がその ref のみに縮退してしまうため、push/PR とは別のステップに分離し、`base`/`head` を渡さずアクション既定のフォールバックに委ねています。
    - **既知の例外（`GoogleGeminiAPIKey` 検出器の除外）**: `trufflehog.yml` の `extra_args` では `--exclude-detectors=GoogleGeminiAPIKey` を指定しています。これは、履歴書き換えコミット `57d12b2`（Firebase 資格情報を履歴から抹消した際のセキュリティ対応コミット）のコミットメッセージに監査目的で記載された、既に GCP 側で無効化済みの Firebase Web API key（`AIzaSy...` 形式）を誤検知するためです。Firebase Web API key は Gemini API key と同じ `AIzaSy...` 形式を共有するため検出器側で区別できません。本プロジェクトは Gemini API キーを CI シークレットとして使用しない方針（`.claude/rules/project.md`）のため実害なく除外できます。ただしこの除外は全履歴スキャンだけでなく、これから積まれる新規コミットにも一律に適用されるため、検知力低下が新規コミットへ波及しないよう、**PR 実行時のみ PR の差分レンジ（base〜head）を全検出器（除外なし）で再スキャンする補完ステップ**を追加しています。誤検知の原因コミット `57d12b2` は通常の PR の base より前に存在するため、この補完ステップで再び誤検知することはありません。この構成でも検知できないのは **push イベント（PR を経由しない直接 push）で新規に混入した `AIzaSy...` 形式キー**のみであり、この形式のキーについては、`gitleaks.yml`（`.gitleaks.toml` の `useDefault=true` により有効化されている `gcp-api-key` ルール）および GitHub Secret Scanning が代替の検出手段として機能します。なお、検出器全体ではなく該当する値のみを除外する代替案（値単位の除外）は、TruffleHog の `--exclude-detectors` が検出器単位でしか除外できないことに加え、該当値がコミットメッセージ内に存在するため行番号を持つ走査対象（ファイル）にのみ適用可能な `trufflehog:ignore` コメントでも除外できないことから、現状の TruffleHog CLI では実現できません（実機検証で確認済み）。
  - **インフラ識別子の変数化**: S3 バケット名や CloudFront ディストリビューション ID などのインフラ識別子は、漏洩時のリスクを低減し運用を柔軟にするため、ワークフローファイル内にハードコードせず GitHub Repository Variables（例: `${{ vars.S3_BUCKET }}`）を利用して動的に参照する構成としています。ただし、変数化以前のコミット履歴には旧値が残ります。これらは秘密情報ではないため履歴の書き換えは行わず、露出の低減は今後のコミットに限られます。
- **GitHub Actions 権限の最小化**: すべてのワークフローにおいて Principle of Least Privilege（最小権限の原則）を徹底し、ブラストラジアス（被害範囲）を最小化しています。
  - **トップレベル権限の最小化**: ワークフローのトップレベル `permissions:` は最小化（デフォルトを `contents: read` または `{}` とし、不要な権限を持たせない）しています。
  - **ジョブレベルでの権限付与**: 必要な書き込み・読み取り権限（`security-events: write`, `issues: write`, `pull-requests: write`, `pull-requests: read`, `checks: write`, `actions: read` など）は、各ジョブレベルでのみ明示的に付与しています。さらに、明示的な書き込み権限が不要なジョブであっても、`contents: read` 等の最小限の権限を明示的に定義することで、暗黙的な権限の継承や意図しない動作を防いでいます。
  - **対象ワークフロー**: `hadolint.yml`, `lighthouse.yml`, `markdownlint.yml`, `pre-commit.yml`, `shellcheck.yml`, `trufflehog.yml`, `dependency-review.yml`, `actionlint.yml` をはじめとする全ての CI セキュリティスキャンワークフローにおいて、各ジョブに必要な権限のみを厳密に割り当てています。
  - **設定レベルの制限**: なお、GitHub Actions の権限はワークフローレベルまたはジョブレベルでのみ設定可能であり、ステップレベルでは設定できません。
- **pull_request_target の使用禁止（フォークPRからの漏洩防止）**: フォーク元から悪意あるコードが送られた際、`pull_request_target` トリガーはフォークからの PR であってもベースリポジトリのシークレットにアクセスできてしまうため、漏洩の定番経路となります。本リポジトリでは原則として `pull_request_target` の使用を禁止し、安全な `pull_request` トリガーを使用することで、フォーク PR からの意図しないシークレット流出を防ぎます。さらに、ローカルの `pre-commit` フック (`forbid-pull-request-target`) にて、GitHub Actions ワークフローファイルに対する `pull_request_target` の追加を自動的に検知しブロックします。
- **運用上の責任**: CI が落ちた場合、対象のコミットに含まれる漏洩疑いのコードを適切に修正し（必要であればシークレットをローテートし）、マージブロックを解消すること。

## 3. 定期監査と自動防御

継続的な監視と外部からの自動防御機構です。

- **仕組み**:
  - `codeql.yml`, `trivy.yml`, `gitleaks.yml` のスケジュール実行による監査。
  - `zizmor.yml`, `actionlint.yml` のスケジュール実行による GitHub Actions ワークフロー設定の定期監査（ツールのルール更新に伴う新たな設定ミスの自動検知）。
  - `osv-scanner.yml` による OSS 脆弱性スキャン。検出された脆弱性は SARIF 形式で GitHub Code Scanning（Advanced Security）へアップロードされ、一元的に可視化・管理されます。
  - `pre-commit.yml` のスケジュール実行による、`detect-secrets` やカスタムフック（`forbid-sensitive-files`, `forbid-pull-request-target`等）を用いた定期監査。これにより、ルールの自動更新後に現在のツリーにある既存ファイルに新たな違反がないかを継続的に確認します（過去のコミット履歴のスキャンは `gitleaks.yml` および `trufflehog.yml` が担当します）。
  - `trufflehog.yml` による包括的なシークレット検証（`GoogleGeminiAPIKey` 検出器を除く。除外理由と代替検査は「2. CI 検知」を参照）。PR・Push 時のリアルタイムブロックも含め、毎回リポジトリ全履歴に対してシークレット検証を実施します（スケジュール／手動実行時は既定のフォールバックによる走査となる点が異なります。詳細は「2. CI 検知」を参照）。
  - `sbom.yml` による SBOM (Software Bill of Materials) の自動生成と、GitHub Dependency Graph への依存関係の登録（リポジトリの Settings → Security → Code security and analysis から Dependency graph を有効化すること）。
  - GitHub Secret Scanning と Push Protection（リポジトリの Settings → Security → Code security and analysis から必ず有効化すること）。
- **対応**: 過去の履歴に漏洩が検知された場合や、依存パッケージに脆弱性が発見された場合は、すみやかにセキュリティポリシー（`SECURITY.md`）に従って対処すること。

### pre-commit ローカル防御フックの自動最新化

ローカルおよび CI 環境で動作する `pre-commit` フック（`gitleaks` や `trufflehog` など）のシークレット検知ルールを常に最新状態に保つため、定期的な自動更新メカニズムを導入しています。

- `.github/dependabot.yml` の `pre-commit` エコシステム設定により、`.pre-commit-config.yaml` に定義されている各種フックのリビジョンを最新に更新する Pull Request が Dependabot によって自動作成されます。SHA 固定（コミット SHA + `# frozen: <tag>` 形式のバージョンタグコメント）の形式のまま更新されるため、GitHub Actions の外部アクション同様、タグ参照への巻き戻りは発生しません。`# frozen: <tag>` コメントが無いと Dependabot はタグを解決できず、デフォルトブランチの HEAD SHA に更新してしまうため、この形式は必須です。
- これにより、新たなシークレットパターンへの対応漏れを防ぎ、CI とローカル環境間のバージョン乖離（ドリフト）を解消します。
- なお、rev 更新に伴う `.secrets.baseline` の再生成は不要です。`rev:` 行は `.secrets.baseline` の `should_exclude_line` フィルタで走査対象から外しているため（後述の「`rev:` 行の除外フィルタ」節）、rev が更新されても detect-secrets hook が落ちることはありません。したがって Dependabot の PR で detect-secrets hook が失敗した場合は、ベースラインを再生成して通すのではなく**別の原因を疑ってください**（ベースラインの再生成は、検出された内容を確認せずに握りつぶす操作になり得ます）。
- 以前は独立した cron ワークフロー（`pre-commit-autoupdate.yml`）で `pre-commit autoupdate` を実行していましたが、Dependabot の `pre-commit` エコシステムと同じファイルを異なるスケジュールで更新し合う二重 automation となっていたため廃止し、Dependabot 側に一本化しました。

## 万が一漏洩してしまった場合

シークレットがプッシュされてしまった場合は、**該当のシークレットを直ちに無効化（ローテート）してください**。コミット履歴からの削除（force push 等）だけでは、すでにサードパーティに漏洩しているリスクを排除できません。その後、本ドキュメントや防御設定のギャップを埋める改善を検討してください。

### AIエージェントコンテキストの漏洩防止について

AI エージェントの作業ディレクトリ（`.bolt/`, `.lovable/`, `.devin/`, `.openhands/`, `.claude/`, `.cursor/`, `.aider*/`, `.continue/`, `.windsurf/`, `.cline/`, `.zeal/` など）は、`.gitignore` で除外されていることに加え、万が一ステージングされた場合でも `.gitattributes` によって diff 出力が無効化（`-diff`）されています。これにより、PR レビュー等の過程でエージェントが保持しているシークレットやプロンプト履歴が意図せず露出することを防ぎます。
さらに、`.vscode/settings.json` を通じて各種 AI アシスタントのワークスペース走査対象からこれらと特定のファイル群（DB ダンプファイルなど）を除外することで、意図しないコンテキストのインジェストや AI 経由の漏洩を未然に防止しています。

### detect-secrets によるベースライン管理

新たに `detect-secrets` を導入し、`.secrets.baseline` を用いたシークレット混入のベースライン管理を追加しました。

- 既存のソースコードに含まれる誤検知等はベースラインとして除外され、新規コミット時にのみ新たに混入したシークレットを `pre-commit` フックで検知します。

#### `rev:` 行の除外フィルタ

`.pre-commit-config.yaml` の `rev:` には pre-commit フックを固定する 40 桁のコミット SHA が書かれており、detect-secrets はこれを `Hex High Entropy String` として検出します。検出結果をベースラインにハッシュ値で記録する方式では、Dependabot が `rev` を更新するたびに記録と実値が食い違って CI が落ちるため、`.secrets.baseline` の `filters_used` に `detect_secrets.filters.regex.should_exclude_line` を追加し、`rev:` 行そのものを走査対象から外しています。

このフィルタを読み書きする際は、以下の 3 点に注意してください。

- **パターンは行末まで縛ります**。`should_exclude_line` は行全体を走査対象から外すフィルタです。終端を縛らないと `rev:` 行に何を書き足しても一緒に除外されるため、`rev: <SHA> aws_secret_access_key = ...` のような混入行が無検査になります。`.pre-commit-config.yaml` は Dependabot が毎週書き換えるファイルであり、コンフリクト解消やマージの事故で `rev:` 行に別の値が混ざる経路は現実にあります。終端は `\s*(#.*)?$` と書いてください。`\s*$` だけで締めると `# frozen: <tag>` コメントに阻まれてどの行にも一致せず、下の引用符の罠と同じ「無言で効かない」状態になります。
- **除外はファイルを問わず効きます**。`should_exclude_line` はファイル名を受け取らず行の内容だけで判定する（`detect_secrets/filters/regex.py` の `should_exclude_line(line: str) -> bool`）ため、対象は `.pre-commit-config.yaml` に限定されません。リポジトリ内のどのファイルであっても `rev:` キーに 40 桁 hex が書かれた行は detect-secrets の検査対象から外れます。将来この形の行を別の設定ファイルに追加する場合は、実在のシークレットが紛れ込んでも detect-secrets では検出されない点を踏まえてください（`gitleaks` / `trufflehog` 等は独自パターンで全ファイルを走査するため、多層防御自体は維持されます）。
- **パターンには引用符を含めます**。detect-secrets は YAML を正規化してからフィルタに渡すため、フィルタが受け取る行は `rev: "b859c0df..."` の形になります。`^\s*rev: [0-9a-f]{40}` のように引用符を考慮せずに書くとどの行にも一致せず、**フィルタが無言で効かない**状態になります。

この挙動は `scripts/test_secrets_baseline_precommit_rev.py` が detect-secrets 本体を実行して固定しています（CI では `pre-commit.yml` の `Run scripts unit tests` で実行）。除外フィルタを外したベースラインでは同じ入力が検出されることもあわせて検証しているため、テストが素通りしていないことを確認できます。**このフィルタの `pattern` を変更する際は、本節と同テストの両方を更新してください**（`.gitleaks.toml` と `scripts/test_gitleaks_pii_email.py` に定めているものと同じルールです）。このフィルタは効かなくなる方向は CI が赤くなって気づけますが、**除外が広がる方向は無言で通る**ため、回帰テストでの固定が唯一の検知手段になります。

ベースラインを再生成する必要が生じた場合は、必ず `detect-secrets scan --baseline .secrets.baseline` を使ってください。`detect-secrets scan > .secrets.baseline` のようにリダイレクトすると `filters_used` の `should_exclude_line` が消え、rev 更新での誤検知が再発します。なお `--update` は detect-secrets 1.5.0 に存在しないフラグです。

#### 開発環境の前提条件とセットアップ

ローカル環境でベースラインの更新や検証を行うには、以下の環境が必要です。

- Python: >= 3.11
- パッケージマネージャー: pip

  ```bash
  pip install -r requirements.txt
  ```

### Dependabot による定期監査と自動アップデート

Dependabot を用いて、定期的に利用パッケージのアップデートを確認・適用しています。

- `.github/dependabot.yml` にて `npm`, `github-actions`, `docker`, `pip` の依存エコシステムを設定し、最新のパッケージ（特に脆弱性修正が含まれるバージョン）へ自動的に追従できるようにしています。
- `github-actions`, `docker`, `pip` の各エコシステムでは `groups` 設定によりすべてのアップデートが 1 つのプルリクエストにまとめられ、`npm` エコシステムでは密結合な Jest スタックのみがグループ化されています。これにより、監査のノイズを軽減し、重要なセキュリティアップデートの見落としを防ぎます。
- これにより、`docker` で利用するイメージや CI 上のアクション等の防衛層が、脆弱性修正を含む最新バージョンへ追従し、セキュリティ態勢を維持します。なお、シークレット検出パターン自体の更新は Dependabot の対象外であり、gitleaks や trufflehog 等のツールが担当します。
- また、`pip` パッケージについても、`pre-commit` や `detect-secrets` などのローカルおよび CI 上のシークレット検知ツールのバージョンアップに自動追従するよう設定されています。

### 新規追加: IDEワークスペース、OS依存ファイル、およびエディタ一時ファイルの漏洩防止強化

新たに、IDE 固有の設定ファイル（`.idea/`、`.vscode/launch.json`、`.vscode/tasks.json` 等）、エディタ拡張機能設定（`sftp.json`、`ftp-sync.json` 等）、OS 自動生成ファイル（`.DS_Store`、`Thumbs.db`、`desktop.ini` 等）、および各種エディタの一時ファイル（`*.sw[a-p]`, `*~`等）について、`.gitignore` で未追跡の不要なファイルの追跡開始を防ぎ、`.gitattributes` で diff 出力を無効化し、`.vscode/settings.json` でワークスペースの表示・検索対象から除外し、`.pre-commit-config.yaml` でコミット前にステージング済みファイルをブロックする設定を追加しました。これにより、デバッグ用のローカル環境変数や一時的なシークレットが意図せずコミットされるリスクを未然に防止します。なお vim のスワップファイルは、同一ファイルを 2 つ以上のインスタンスで開くと `.swp` → `.swo` → `.swn` → … と名前がずれていくため、GitHub 公式の `Global/Vim.gitignore` と同じレンジ指定 `*.sw[a-p]` で一括して対象にしています。

### 新規追加: pre-commit ローカル防御フックの厳格化

さらに、意図しない機密情報（AI の作業ディレクトリ、汎用的なシークレットファイル、パッケージマネージャーの設定ファイル、DB のダンプファイル、PII データのエクスポートファイル (`*.csv`, `*.tsv`, `*.xls`, `*.xlsx`, `*.xlsm`, `*.jsonl`, `*.ndjson`)、`*.log`ファイル等の作業ログ）、ならびに各種キーストア（`*.jks`, `*.keystore`, `*.truststore`）、VPN 設定（`*.ovpn`）、パスワードマネージャー（`*.kdbx`, `*.kdb`）、ネットワークキャプチャ（`*.pcap`, `*.pcapng`）、シェル履歴（`.*_history`）、および DB クライアント設定（`.dbeaver-data-sources.xml`）の漏洩を未然に防ぐため、`.pre-commit-config.yaml` にてローカル定義のカスタムフック `forbid-sensitive-files` を追加・強化しました（`repo: local` はフックの定義形式を示すもので、実行自体は `.github/workflows/pre-commit.yml` の `pre-commit run --all-files` により CI 上でも行われます）。これにより、`.gitignore` や `.gitattributes` での漏れがあった場合でも、コミットの段階でステージングを自動的にブロックし、多層的な防御をより強固にしています。

#### 正当なフィクスチャをコミットしたい場合の手順

`*.csv` / `*.tsv` / `*.jsonl` / `*.ndjson` は、テスト用フィクスチャとして正当にコミットしたいケースがあります。このとき **`git add -f` は回避手段になりません**。`git add -f` が無効化するのは `.gitignore` だけで、`pre-commit` はステージング済みのファイルに対して走るため、`files` にマッチした時点でフックは必ず失敗します。

また `git commit --no-verify` は `gitleaks` / `detect-secrets` / `zizmor` を含む**全フックを丸ごと飛ばす**操作であり、最も危険な逃げ道になるため使用しないでください。

正しい手順は、`.pre-commit-config.yaml` の `forbid-sensitive-files` フックの `exclude` に許可パスを追加することです。PII を含まないことを確認したフィクスチャに限り、`test/fixtures/` 配下の `*.csv` / `*.tsv` / `*.jsonl` / `*.ndjson` をあらかじめ許可済みとしています。これ以外のパスを許可する場合は、`exclude` に明示的なパスを追加してレビューを受けてください。

### GitHub Actions permissions 最小化

GitHub Actions のワークフローにおいて、シークレット漏洩や不正アクセスのリスクを最小化するため、権限設定（`permissions:`）は最小権限の原則（Least Privilege）に従います。

- **ワークフローレベルでの `read-all` の禁止**: `permissions: read-all` は、デフォルトトークンに対してリポジトリ内のすべてのスコープ（issues, PRs, deployments 等）への読み取り権限を包括的に付与するため使用を禁止します。
- **デフォルトの最小権限**: 各ワークフローのトップレベルでは、原則として `permissions: contents: read`（またはそれより厳しい `{}`）をデフォルトとして設定します。
- **ジョブレベルでの権限付与**: 書き込み権限（`security-events: write`, `id-token: write` 等）や追加の読み取り権限が必要な場合は、ワークフロー全体ではなく、その権限を必要とする個別のジョブ（`jobs.<job_id>.permissions:`）に限定して付与します。

### ライセンスコンプライアンス監査

定期的な監査の一環として、利用している依存パッケージ（OSS）のライセンスコンプライアンス監査を導入しています。

- `.github/workflows/license-compliance.yml` にて、`license-checker` を利用して予期せぬ商用利用不可ライセンス（GPL 等）が混入していないかを確認します。
- このスキャンは、PR 時、プッシュ時、およびスケジュールトリガーにより自動で実行され、法務リスクの低減に寄与します。

### 新規追加: APIクライアント環境設定ファイルの漏洩防止強化

新たに利用される API クライアント（VS Code REST Client, Postman, Insomnia 等）の環境設定ファイル (`http-client.env.json`, `postman_environment.json`, `insomnia_*.json` など）についても、他のツールと同様に `.gitignore`, `.gitattributes`, `.vscode/settings.json`, および `.pre-commit-config.yaml` を用いて、意図しないステージングや diff 出力を防ぐ設定を追加しました。

### 新規追加: クラウド構成ファイルと IaC 変数の漏洩防止強化

各種クラウドプロバイダやホスティングプラットフォームの設定ディレクトリ（`.aws/`, `.kube/`, `.gcp/`, `.azure/`, `.vercel/`, `.netlify/`）や、Terraform 等の IaC ツールで利用される変数ファイル（`*.tfvars`, `*.auto.tfvars`, `*.tfvars.json`, `*.auto.tfvars.json`）について、`.gitignore`, `.gitattributes`（`-diff`）, および `.vscode/settings.json` での除外設定を強化しました。さらに、`.pre-commit-config.yaml` のローカル専用カスタムフック `forbid-sensitive-files` においてもこれらのファイルのステージングをブロックするように設定しており、意図しないインフラ情報や認証情報の流出をより強固に防いでいます。

### AIエージェントコンテキストの漏洩防止の追加

新たに利用される AI エージェントの作業ディレクトリ（`.bolt/`, `.lovable/`, `.devin/`, `.openhands/`, `.roo/`, `.zeal/`, `.trae/` 等）についても、他のツールと同様に `.gitignore`, `.gitattributes`, `.vscode/settings.json`, および `.pre-commit-config.yaml` を用いて、意図しないステージングや diff 出力を防ぐ設定を追加しました。

### 保護対象パターンの単一ソース化とドリフト検知

保護対象のパターンは `.gitignore` / `.gitattributes` / `.vscode/settings.json` の `files.exclude` / 同 `search.exclude` / `.pre-commit-config.yaml` の `forbid-sensitive-files` という **4 ファイル 5 箇所**に展開されています。これらは人力でのコピーが前提であり、どれか 1 枚の更新漏れが起きても、該当するファイルがリポジトリに 1 つも存在しない限り `pre-commit run --all-files` は緑のままです。防御層が 4 つあるように見えて実は 3 つ、という状態を検知できないことが最大のリスクでした。

これを防ぐため、保護対象パターンの単一ソースを `docs/security/protected-patterns.json` に定義し、`scripts/check_protected_patterns.py` が 5 箇所すべてへの反映状況を検証します。検証は `check-protected-patterns` フック (`.pre-commit-config.yaml` の `repo: local`) として登録され、`always_run: true` / `pass_filenames: false` により該当ファイルの有無に関係なく毎回実行されます。CI 上でも `.github/workflows/pre-commit.yml` の `pre-commit run --all-files` にそのまま乗るため、ドリフトはプルリクエストの時点でブロックされます。

#### 検証の方式

設定ファイル同士の文字列を突き合わせるのではなく、各パターンから代表パス（例: `*.pem` なら `sample.pem` と `nested/dir/sample.pem`）を生成し、**その代表パスを各層が実際に保護するか**という振る舞いを検証します。

| 層              | 判定方法                                                                        |
| --------------- | ------------------------------------------------------------------------------- |
| `gitignore`     | `git check-ignore --no-index` で無視対象かを判定                                |
| `gitattributes` | `git check-attr diff` で `diff` が `unset` かを判定                             |
| `vscode-files`  | `files.exclude` の glob で除外されるかを判定                                    |
| `vscode-search` | `search.exclude` の glob で除外されるかを判定                                   |
| `precommit`     | `forbid-sensitive-files` の `files` にマッチし `exclude` にマッチしないかを判定 |

この方式により、設定ファイル間の表記差そのものではなく、実際に保護されるパスの違いを検証します。たとえば `.aws/**` はリポジトリ直下の `.aws/` のみを対象とし、`**/.aws/**` は下位階層も対象とするため両者は非等価ですが、この振る舞い検証によりそうした差分も防御の穴として正しく検出できます。逆に、単一ソースの `allowlist` に列挙したパス（`.env.example`、`test/fixtures/*.csv` 等）については「保護されて**いない**こと」を検証するため、除外設定を誤って削除した場合にも気づけます。

#### パターンを追加・変更する手順

1. `docs/security/protected-patterns.json` に追加する。層ごとの適用可否を変える場合は `layers` を、その理由は `note` を記述する
2. `python3 scripts/check_protected_patterns.py` を実行し、報告された不足箇所を各設定ファイルへ**手動で**反映する
3. 再度スクリプトを実行し、終了コードが 0 になることを確認する

本スクリプトは検証のみを行い、設定ファイルの自動生成・自動書き換えは行いません。`.gitignore` や `.pre-commit-config.yaml` を機械的に書き換える仕組みは、設定破損時の影響が大きく、レビューで差分の意図を追いづらくなるためです。

なお検証は「単一ソースにあるものが設定ファイルへ行き渡っているか」という一方向のみを対象とします。逆方向（設定ファイルにあるが単一ソースに無い）は、防御そのものは効いている状態であり緊急度が低い一方、各設定ファイルの構文を完全に解析する必要があって誤検知を招きやすいためです。設定ファイルへ直接パターンを追加した場合は、単一ソースにも追記してください。

#### 導入時に検出された防御の穴

単一ソース化にあたり、以下の不整合が実際に検出され、あわせて修正しました。

- `.gitignore` の `!.cursor/rules/` が `.cursor/*` より前に置かれており、再包含が打ち消されていました。既に追跡済みの `.cursor/rules/general.mdc` は残るものの、`.cursor/rules/` への新規ファイル追加が無視される状態でした
- `pnpm-lock.yml`（pnpm の旧形式）が `.gitattributes` と `.vscode/settings.json` にのみ存在し、`.gitignore` から漏れていました
- `.gitattributes` のクラウド構成ディレクトリだけが `.aws/**` というリポジトリルート相対の指定で、下位階層の `.aws/` の diff を抑止できていませんでした（AI エージェント用ディレクトリは `**/.bolt/**` 形式）
- `forbid-sensitive-files` が `terraform.tfstate.backup` のような state のバックアップ・世代付きファイルをブロックできていませんでした。拡張子が `.tfstate` で終わらないため、拡張子の列挙では捕捉できていませんでした

### 新規追加: 異種パッケージマネージャーのロックファイルの混入防止

プロジェクトの標準パッケージマネージャー (Bun) 以外の異種ロックファイル (`package-lock.json`, `npm-shrinkwrap.json`, `yarn.lock`, `pnpm-lock.yaml`, `pnpm-lock.yml`) および Yarn Berry の副産物 (`.yarn/`, `.pnp.*`) は `.gitignore` で追跡対象から除外しつつ、`forbid-foreign-lockfiles` カスタムローカルフック (`.pre-commit-config.yaml`) がワークツリー上の実体の有無を毎回検査します。ステージ済みファイルではなくワークツリーを直接検査するため、`.gitignore` によってこれらのファイルがステージされない状態でも、誤って別のパッケージマネージャーで install した痕跡が残っていればコミットをブロックできます。生成そのものは `package.json` の `preinstall` スクリプト (`bunx only-allow bun`) で抑止しています。

### 新規追加: IDEローカル履歴ファイルとプライベートAPI設定ファイルの漏洩防止

IDE 拡張機能（例: VS Code Local History）が自動生成する `.history/` ディレクトリや、開発者がテスト目的で用いる `http-client.private.env.json` といったプライベートな API クライアント環境設定ファイルについて、`.gitignore`, `.gitattributes`, `.vscode/settings.json`, および `.pre-commit-config.yaml` への除外・ブロック設定を追加し、漏洩防止を強化しました。これにより、エディタの一時的なバックアップや、プライベートな資格情報が意図せずコミットされるリスクを防ぎます。
