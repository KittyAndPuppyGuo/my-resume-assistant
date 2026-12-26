# AI 求职助手

一个基于 Next.js 的求职辅助应用。用户可以上传 PDF 简历、粘贴目标岗位描述，获取岗位匹配分析、简历优化建议、求职信和面试问题，并查看历史分析记录。

项目使用 DeepSeek 完成 AI 分析，使用 Supabase 提供用户登录、业务数据和历史记录存储。

## 环境要求

- Node.js 22 LTS（项目部署配置使用的版本）及 npm
- 一个可用的 [DeepSeek API Key](https://platform.deepseek.com/api_keys)
- 一个已创建好的 Supabase 项目

## 1. 安装依赖

进入项目根目录后执行：

```powershell
npm install
```

安装完成后会自动运行 `postinstall`，将 PDF.js 的 worker 文件复制到 `public/pdf.worker.min.mjs`。

## 2. 配置环境变量

如果项目根目录还没有 `.env.local`，先复制示例文件：

```powershell
Copy-Item .env.local.example .env.local
```

编辑 `.env.local`，确认包含以下配置：

```dotenv
DEEPSEEK_API_KEY=你的 DeepSeek API Key

# 可选，不填写时默认使用 deepseek-chat
# DEEPSEEK_MODEL=deepseek-chat

NEXT_PUBLIC_SUPABASE_URL=你的 Supabase 项目 URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=你的 Supabase publishable key
SUPABASE_DB_URL=你的 Supabase PostgreSQL 连接地址
```

各项配置说明：

| 变量 | 是否必填 | 说明 |
| --- | --- | --- |
| `DEEPSEEK_API_KEY` | 是 | DeepSeek API Key，仅在服务端使用，不要添加 `NEXT_PUBLIC_` 前缀。 |
| `DEEPSEEK_MODEL` | 否 | DeepSeek 模型名称，默认值为 `deepseek-chat`。 |
| `NEXT_PUBLIC_SUPABASE_URL` | 是 | Supabase 项目的 Project URL，可在项目的 API 设置中找到。 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 是 | Supabase 项目的 publishable key，不要填写 `service_role` key。 |
| `SUPABASE_DB_URL` | 是 | Supabase 的 PostgreSQL 连接字符串，用于服务端保存分析历史、在线简历页和执行数据库脚本。 |
| `NEXT_PUBLIC_SITE_URL` | 否 | 公开简历页生成 canonical 和分享链接时使用的站点地址，例如 `http://localhost:3000`。 |

> 连接字符串可在 Supabase 控制台的数据库连接页面获取，请将其中的数据库密码替换为真实密码；如果密码含有特殊字符，需要先进行 URL 编码。不要在值两侧添加引号。
>
> `.env.local` 已被 Git 忽略。请勿提交真实 API Key 或数据库连接地址。

## 3. 初始化 Supabase

全新 Supabase 项目首次启动时，需要创建业务表、权限策略和用户注册触发器。以下命令需要在项目根目录执行，并且 `.env.local` 中已经配置好 `SUPABASE_DB_URL`：

```powershell
node scripts/apply-supabase-schema.mjs
node scripts/run-supabase-sql.mjs supabase/auth_profile_trigger.sql
node scripts/verify-auth-trigger.mjs
```

脚本用途：

1. `apply-supabase-schema.mjs`：执行 `supabase/init_tables.sql`，创建 `profiles`、`resumes`、`jobs`、`analyses`、`usage_events` 等表及 RLS 策略。
2. `run-supabase-sql.mjs`：创建注册时自动生成用户资料的触发器和函数。
3. `verify-auth-trigger.mjs`：检查触发器和函数是否创建成功。

从 1.0 升级到 2.0 时，如果旧数据库已经初始化完成，只需执行新增的在线简历页迁移：

```powershell
node scripts/run-supabase-sql.mjs supabase/resume_pages_migration.sql
node scripts/verify-resume-pages-schema.mjs
```

迁移脚本可重复执行。校验命令应显示 `resume_pages` 与 `resume_page_publications` 两张表均已启用 RLS。

正常情况下，校验命令会输出：

```text
TRIGGER on_auth_user_created
FUNCTION private.handle_new_user
```

如果数据库初始化脚本或触发器已经执行过，可以跳过对应步骤；不要对已经初始化完成的数据库重复执行首次建表脚本。

另外，请在 Supabase 控制台的 **Authentication → URL Configuration** 中将 Site URL 设置为本地开发地址：

```text
http://localhost:3000
```

如果项目开启了邮箱验证，新用户注册后需要先点击验证邮件中的链接，再返回项目登录。

## 4. 启动开发环境

执行：

```powershell
npm run dev
```

命令启动成功后，在浏览器打开：

```text
http://localhost:3000
```

未登录时页面会跳转到 `/login`。请先注册并登录，然后即可上传 PDF 简历、粘贴岗位描述并开始分析。

登录后可以从分析结果或历史记录点击“生成在线简历页”，也可以在左侧进入“在线简历页”。工作室支持：

- 上传 PDF 或复用已有分析生成四套主题的可编辑个人主页。
- 自动保存、本地断网恢复和跨窗口版本冲突提示。
- 发布、更新发布、下线与复制无需登录即可访问的公开链接。
- 公开地址格式：`/p/{username}/{slug}`。

公开简历页示例地址为 `http://localhost:3000/p/your-name/frontend-engineer`，访问时不会触发登录。

修改 `.env.local` 后需要停止并重新启动开发服务器，新的环境变量才会生效。

## 以生产模式在本地启动

需要先构建项目，再启动 Next.js 服务：

```powershell
npm run build
npm run start
```

启动后同样访问 `http://localhost:3000`。`NEXT_PUBLIC_SUPABASE_URL` 和 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` 会在构建时写入浏览器端代码，因此请在执行 `npm run build` 前完成配置。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发服务器，默认端口为 `3000`，支持热更新。 |
| `npm run build` | 构建生产版本。 |
| `npm run start` | 启动已构建的生产版本。 |
| `node scripts/copy-pdfjs-worker.mjs` | 手动重新复制 PDF.js worker 文件。 |

## 常见问题

- **页面提示 `Missing Supabase environment variables`**：检查 `NEXT_PUBLIC_SUPABASE_URL` 和 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` 是否填写，然后重启服务。
- **分析时提示未配置 DeepSeek API Key**：检查 `.env.local` 中的 `DEEPSEEK_API_KEY`，然后重启服务。
- **分析后提示保存历史记录失败**：检查 `SUPABASE_DB_URL` 是否正确、数据库网络是否可访问，并确认 Supabase 初始化和注册触发器已经执行。
- **注册后无法保存数据或提示外键错误**：重新执行第二步中的触发器初始化命令，并用校验脚本确认 `on_auth_user_created` 触发器存在。
- **无法读取上传的 PDF**：重新执行 `npm install` 或手动运行 `node scripts/copy-pdfjs-worker.mjs`，确认 `public/pdf.worker.min.mjs` 文件存在。
- **3000 端口已被占用**：使用 `npm run dev -- -p 3001` 改用其他端口，并同步调整 Supabase 的 Site URL。
