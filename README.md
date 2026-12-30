# Hyakunin Isshu

![Build Status](https://github.com/genzouw/hyakuninissyu/actions/workflows/deploy.yml/badge.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

A modern Vue.js application for exploring and learning the **Hyakunin Isshu** (One Hundred Poets, One Poem Each).

This project provides an interactive and user-friendly interface to browse, read, and understand the classic Japanese anthology of 100 waka poems.

## Features

- **Interactive UI**: Built with Vue.js for a seamless and responsive experience.
- **Poem Exploration**: Browse through the 100 poems with ease.
- **Detailed Information**: View the author, original text, and modern translation for each poem.
- **Modern Stack**: Developed using Vue.js, Vuex, Vue Router, and Webpack.

## Prerequisites

Ensure you have the following installed on your local machine:

- **Bun**: `>=1.4.0`（Node.js/npm の代替）

## Installation & Setup

To get a local copy up and running, follow these simple steps:

1. **Clone the repository:**

   ```bash
   git clone https://github.com/genzouw/hyakuninissyu.git
   cd hyakuninissyu
   ```

2. **Install dependencies:**

   ```bash
   bun install
   ```

3. **Run the development server:**

   ```bash
   # serve with hot reload at localhost:8080
   bun run dev
   ```

4. **Open your browser:**
   Navigate to `http://localhost:8080` to view the application.

## Available Scripts

In the project directory, you can run:

- `bun run dev` - ホットリロード付きの開発サーバーを起動します。
- `bun run build` - `dist` フォルダにミニファイ済みの本番用ビルドを生成します。あわせて `dist/sitemap.xml` を自動生成します。
- `bun run check:es` - `dist/js` の本番バンドルに ES2022 を超える構文が含まれないかを検査します。先に `bun run build` を実行してください。CI の `Build` ジョブでも実行します。
- `bun run unit` - Jest を使用したユニットテストを実行します。
- `bun run test:e2e` - 本番ビルドを生成し、Playwright で E2E テスト（主要ルートのスモークと、通常モード・デイリーチャレンジ・AI 対戦のゲーム進行）を実行します。初回のみ `bun x playwright install chromium webkit` でブラウザを取得してください。
- `bun run test:visual` - 本番ビルドを生成し、公開ルートの見た目を基準画像と比較します。基準画像は CI のコンテナ（`.github/workflows/visual-regression.yml`）で撮った Linux 用のため、ローカルの macOS に基準画像がない初回実行では、`-darwin` の画像を生成してテストが失敗します。次回以降はその画像と比較するため、CI の Linux 基準画像との差分は検出できません。CI と同じ比較結果を確認したい場合は、CI の結果を確認してください。
- `bun run lint` - ESLint でコードベースをリンティングします。

## CI/CD および自動コードレビュー

本プロジェクトでは、コードの品質と安定性を維持するために、複数の自動化ツールを活用しています。

- **ESLint & Jest**: GitHub Actions を介した自動リンティングとユニットテスト。
- **Lighthouse CI**: 全てのプルリクエストに対して、パフォーマンス、アクセシビリティ、ベストプラクティス、SEO のスコアを計測します。
- **sitemap.xml の自動生成**: `bun run build` の最後に `build/generate-sitemap.mjs` が実行され、[`sitemap`](https://www.npmjs.com/package/sitemap) パッケージを使って `dist/sitemap.xml` を生成します。掲載する URL は `src/router/index.js` のルート定義から抽出するため、ルートを追加しても sitemap.xml の更新漏れが起きません（ルート引数を含む動的なパスは除外されます）。
- **IndexNow**: SEO および検索エンジンへのインデックス登録を高速化するためのアクションです。`.github/workflows/deploy.yml` 内に設定されています。
  - **事前準備（手動設定）**: IndexNow を利用するためには、API キーを生成してリポジトリの Secrets に `INDEXNOW_KEY` として登録する必要があります。
- **CodeRabbit**: `.coderabbit.yaml` で設定されている、AI コードレビューアシスタントです。
- **Zizmor**: GitHub Actions ワークフローのセキュリティ脆弱性を静的解析するツールです。`.github/workflows/zizmor.yml` にて GitHub Actions ワークフローとして設定されており、生成された SARIF レポートは GitHub Code Scanning にアップロードされます。公開リポジトリでは無料で利用可能です。
- **Repomix**: リポジトリ全体のソースコードを AI が読みやすい単一ファイル（XML 形式）にパッケージングするツールです。`.github/workflows/repomix.yml` にて GitHub Actions として設定されており、生成されたファイル（`repomix-output.xml`）は Artifacts としてダウンロードでき、LLM のコンテキストとしてそのまま活用できます。

## Deployment

This application is configured for deployment to AWS S3 and CloudFront as static content. The deployment is automated via GitHub Actions (`.github/workflows/deploy.yml`).

## Contributing

We welcome contributions from the community! Whether it's a bug report, a new feature suggestion, or a pull request, your help is appreciated.

Please read our [Contributing Guidelines](CONTRIBUTING.md) for details on our code of conduct, and the process for submitting pull requests to us.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE.md) file for details.

## Author

- **genzouw** - [genzouw@gmail.com](mailto:genzouw@gmail.com)

## セキュリティ報告窓口と漏洩防止 (Security Reporting and Leak Prevention)

本リポジトリは公開リポジトリとして運用されるため、認証情報やシークレットの混入を厳格に防止しています。ローカルの `pre-commit` フックに加え、CI では GitHub Secret Scanning や Push Protection を含む多層的な防御を行っています。

脆弱性を発見した場合や、漏洩の兆候を発見した場合は、Issue や Pull Request で公開せず、GitHub Private Vulnerability Reporting を通じて安全にご報告ください。詳細は [SECURITY.md](SECURITY.md) および [漏洩防止と多層防御の仕組み](docs/security/leak-prevention.md) を確認してください。
