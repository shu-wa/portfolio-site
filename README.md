# Portfolio Site

## 概要

就職活動で自身の制作物や技術経験を紹介するために作成したポートフォリオサイトです。

コンセプトは「とりあえず、なんでもやってみる。」。短い自己紹介の直後に制作物を掲載し、作品詳細へ移動できるようにしています。ミニ体験はページ下部にまとめています。

TSUDOWAは一般公開向けの説明だけを表示し、内部システムの説明とGitHubリンクは公開APIにも含めません。管理画面のJSON取り込みと編集は引き続き利用できますが、Cognitoの `portfolio-admin` グループに所属する管理者だけを許可します。

検証・設定の詳細は [Security Review](docs/SECURITY_REVIEW.md) と [Design Review](docs/DESIGN_REVIEW.md) を参照してください。

Next.js、TypeScript、Tailwind CSSを用いてフロントエンドを実装し、AWS Amplify Hostingで公開しています。
また、お問い合わせフォーム、API、DynamoDB保存、Cognito認証付き管理画面を実装し、単なる静的サイトではなく、バックエンド連携を含むWebアプリケーションとして構築しました。
作品情報はDynamoDBで管理し、Cognito認証付き管理画面から追加・編集・削除できるようにしました。
お問い合わせ内容もDynamoDBに保存し、管理画面から確認・削除できます。

## 公開URL

https://main.d217a718xi2gst.amplifyapp.com/

## GitHub

https://github.com/shu-wa/portfolio-site

## 使用技術

* Next.js
* TypeScript
* Tailwind CSS
* AWS Amplify Hosting
* Amazon DynamoDB
* Amazon Cognito
* IAM
* Git / GitHub

## 主な機能

* 自己紹介の表示
* 制作物一覧の表示
* 制作物詳細ページ
* 作品情報取得API
* お問い合わせフォーム
* お問い合わせ内容のDynamoDB保存
* Cognitoによる管理者ログイン
* 管理画面でのお問い合わせ一覧表示
* GitHub連携による自動デプロイ

## システム構成

```text
ユーザー
↓
AWS Amplify Hosting
↓
Next.js
├─ 作品一覧・作品詳細ページ
├─ GET /api/projects
├─ POST /api/contact
└─ /admin 管理画面
     ↓
     Amazon Cognitoで認証
     ↓
     GET /api/contacts
     ↓
     DynamoDBからお問い合わせ一覧を取得
```

## AWS構成

### AWS Amplify Hosting

GitHubリポジトリと連携し、mainブランチにpushすると自動でビルド・デプロイされる構成にしています。

### Amazon DynamoDB

お問い合わせフォームから送信された内容を保存するために使用しています。

保存している主な項目は以下です。

* id
* name
* email
* message
* createdAt

### Amazon Cognito

管理画面のログイン機能に使用しています。
ログインUIでは新規登録を非表示にし、管理APIは `portfolio-admin` グループなどで明示した管理者だけを許可します。Cognito自体の新規登録禁止・MFAはAWS側で確認してください。

### IAM

AmplifyのCompute roleにDynamoDBへの書き込み・読み取り権限を付与し、アクセスキーをコードに直接書かずにAWSリソースへアクセスしています。

## 掲載している制作物

### TODO・イベントカレンダー

インターンシップでチーム制作した、PC版とモバイル版を含むWebPerformer-NXアプリです。TODO側の実装と成果物のマージ・統合を担当しました。アプリ全体が個人制作であるという意味ではありません。

公開用の作品情報は `data/todo-event-calendar.json` です。この作品に限り、同じslugのDynamoDB登録がない場合にも公開一覧を補完します。既存のDynamoDB作品は保持し、管理画面の作品データは変更しません。管理画面へこのJSONをインポートすると、その登録内容が優先されます。ソース管理側の掲載を完全に取り消す場合は、このJSONの参照と補完処理も外してください。

ソースは https://github.com/shu-wa/todo-event-calendar に公開しています。アプリ定義は実行環境IDなどを除いたもので、実行にはWebPerformer-NX環境とDB設定が必要です。登録作業では元環境の実行検証は行っていません。

### 飲食店注文・在庫管理システム

JavaとMySQLを用いて、店舗選択、メニュー検索、注文、在庫管理、売上確認を行えるCLIシステムを作成しました。

大学の4人チーム制作で、設計・検索機能・統合を担当しました。公開コードは授業後の保守版です。ソースは https://github.com/shu-wa/restaurant-order-system 、紹介用JSONは `data/restaurant-order-system.json` にあります。実行結果の画像は `public/images/restaurant-order-system/` に置いています。

この作品はJSONの `updatedAt` を公開改訂日時として扱います。DB側が古い、または日時がない場合は確認済みのJSONを公開し、それ以降に管理画面から更新した作品はDB側を優先します。一覧・詳細・公開APIは同じ判定を使用し、管理APIで取得する原データは変更しません。掲載を取り消す際はJSON参照と補完処理も外してください。

### マインスイーパーRPG

PythonのPyxelを用いて、マインスイーパーにHP、敵の攻撃、旗による防御要素を追加したゲームを作成しました。

### 8パズル自動解法

Pythonで8パズルを実装し、幅優先探索による自動解法機能を追加しました。

### 大学での制作

RAYMIX（4人チームの謎解きシステム）、Locker Point、手形状の画像分類、Raspberry Piのブラウザチャット、カップの3D CADを掲載しています。紹介は `data/university-works.json`、公開画像は `public/images/university/` にあります。授業資料、元の提出物、参加者の氏名や学籍番号は掲載していません。

既存3作品の公開コードと画面は `data/university-work-links.json` に記載し、同じ作品に管理画面で保存済みのリンクや画像がなければ補います。保存済みの紹介文は変更しません。リンクや画像の補完を取り消す場合は、このJSONの該当項目を削除してください。

### Orbisult / desktopirates

OrbisultはWebとApp Storeで提供中のToDoアプリです。公開紹介は `data/orbisult.json` で管理し、公開ページには非公開リポジトリや運用情報を出しません。desktopiratesはUnity製のWindows向け航海RPGで、紹介は `data/desktopirates.json` にあります。

公開一覧ではOrbisultを2番目に表示し、それ以外の作品の相対順は維持します。カテゴリー絞り込みは一覧の順を保ち、下部のミニ体験の切り替えとは連動しません。

## 工夫した点

* 作品データを分離し、トップページと詳細ページの両方で再利用できるようにしました。
* Next.jsの動的ルーティングを用いて、作品ごとの詳細ページを作成しました。
* API Routeを用いて、作品情報やお問い合わせ処理をAPI化しました。
* お問い合わせフォームから送信された内容をDynamoDBに保存できるようにしました。
* Cognitoによるログイン機能を追加し、管理者のみが問い合わせ一覧を確認できるようにしました。
* IAMロールを用いることで、アクセスキーをコードに書かずにAWSリソースへアクセスする構成にしました。
* GitHubにpushするとAWS Amplifyで自動デプロイされるようにしました。

## 今後の改善予定

* AWS上のMFA、最小権限、監視設定の継続確認
* 実機・スクリーンリーダーでの体験確認
* 制作物の実際のスクリーンショット・デモ映像の充実
