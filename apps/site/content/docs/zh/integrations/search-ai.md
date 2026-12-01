---
title: 搜索和 Ask AI
description: 配置本地搜索、Cloudflare AI Search、Ask AI、引用、流式响应和限流。
order: 2
---

# 搜索和 Ask AI

svedocs 会为每个页面和章节生成搜索记录。本地搜索、Algolia、Typesense、Cloudflare 索引和 Ask AI 引用都可以直接使用这些记录。

## 运行时路由

```ts title="src/routes/api/search/+server.ts"
import { createConfiguredSearchResponse } from 'svedocs/search';
import config from 'virtual:svedocs/config';
import records from 'virtual:svedocs/search';
import { getRuntimeEnv } from '#lib/server/env.js';

export const GET = ({ request }) => {
  return createConfiguredSearchResponse(config, records, request, {
    env: getRuntimeEnv()
  });
};
```

生成模板默认使用这条运行时路由。它会读取 `svedocs.config.ts`，选择 `local`、`algolia`、`typesense` 或 `cloudflare-ai-search`。缺少凭据或绑定时，路由会改用本地搜索。

```ts title="src/routes/api/ask/+server.ts"
import { createConfiguredAskResponse, createMemoryRateLimiter } from 'svedocs/ai';
import config from 'virtual:svedocs/config';
import records from 'virtual:svedocs/search';
import { getRuntimeEnv } from '#lib/server/env.js';

const rateLimiter = createMemoryRateLimiter({ windowMs: 60_000, max: 30 });

export const POST = ({ request }) => {
  return createConfiguredAskResponse(config, records, request, {
    env: getRuntimeEnv(),
    rateLimiter
  });
};
```

`createConfiguredAskResponse` 会根据配置选择 `mock`、`cloudflare-ai-search`、`cloudflare-workers-ai` 或 `openai-compatible`。开发环境缺少凭据时，它会返回带本地引用的模拟回答，而不是直接报错。

## 本地搜索

本地搜索直接使用生成的索引文件。`locale` 和 `kind` 查询参数可以限定参与排序的记录范围。

打开默认搜索框时，浏览器只读取一小份推荐页面摘要。首次输入查询时再加载当前语言的全文记录。`search.scope: 'all'` 会搜索所有语言。浏览器在 Worker 中建立索引，短时间内重新打开搜索框可以复用它。静态托管即可提供这些文件。

输入完整页面标题可以直达页面，输入完整章节标题可以跳到对应锚点。MiniSearch 也支持前缀、拼写纠错和驼峰标识符中的单词。中日韩文本可以直接连续输入。

输入完整问句时，搜索会根据词语在当前文档中的出现频率排序。词语出现在章节标题里，权重高于出现在正文里。整页和章节共有的段落会归到对应章节，方便直接跳转。记录加载完成后也可离线查询。

```txt
/api/search?q=cloudflare&locale=zh
```

## Algolia

把 `search.provider` 设成 `algolia`，并在运行环境里提供 `ALGOLIA_APP_ID`、`ALGOLIA_SEARCH_KEY`、`ALGOLIA_INDEX_NAME`。适合已经有 DocSearch 或托管索引流程的站点。

## Typesense

把 `search.provider` 设为 `typesense`，并提供 `TYPESENSE_HOST`、`TYPESENSE_SEARCH_KEY`，还可以设置 `TYPESENSE_COLLECTION`。Typesense 适合需要自行托管并希望支持快速拼写纠错的团队。svedocs 通过 REST 调用它，不会给生成站点增加额外的运行时依赖。

## Cloudflare AI Search

这项集成支持当前的 `ai_search` 和 `ai_search_namespaces` 绑定。新站点默认使用本地搜索。

## 索引

建立索引前，先在 AI Search 实例的 `custom_metadata` 中把 `locale` 和 `kind` 配置为 `text` 字段。默认主题发送的过滤条件依赖这两个字段；未配置时会出现 `metadata_filter_unknown_field` 错误。创建 Worker 绑定不会自动上传文档。

设置 `CLOUDFLARE_ACCOUNT_ID` 和具备 AI Search 写入权限的 `CLOUDFLARE_API_TOKEN`，然后上传索引：

```sh
svedocs index --provider cloudflare-ai-search --dry-run
svedocs index --provider cloudflare-ai-search --strategy replace --wait
```

索引命令会上传 Markdown 文档，可以显式删除旧记录，并逐条报告失败。展示信息存放在紧凑的 `svedocs` JSON 字段中，`locale` 和 `kind` 则继续作为可过滤字段保留。

## Ask AI

Ask AI 运行时路由支持 JSON 和事件流响应。只要绑定支持 `chatCompletions({ stream: true })`，Cloudflare AI Search 就可以直接传递 token 流；其他服务会返回结构化的回答和引用事件。请求体可以带上 `locale` 或 `kind`，默认主题会自动发送当前过滤条件。

## OpenAI 兼容

把 `ai.provider` 设为 `openai-compatible`，并提供 `OPENAI_COMPATIBLE_API_KEY`、`OPENAI_COMPATIBLE_MODEL`，还可以设置 `OPENAI_COMPATIBLE_BASE_URL`。svedocs 会根据本地搜索记录组合一段简短的 RAG 提示词，再发送给兼容 Chat Completions 的服务，例如 OpenAI、OpenRouter、Groq、Together 或私有网关。

需要自行控制路由细节时，可以直接导入 `createAlgoliaSearchProvider`、`createTypesenseSearchProvider`、`createCloudflareAiSearchProvider`、`createWorkersAiProvider` 或 `createOpenAiCompatibleProvider`，再把结果传给 `createSearchResponse` 或 `createAskResponse`。

## 限流

```ts
import { createCloudflareKvRateLimiter } from 'svedocs/ai';
import { env } from 'cloudflare:workers';

const rateLimiter = createCloudflareKvRateLimiter({
  namespace: env.SVEDOCS_RATE_LIMIT,
  windowMs: 60_000,
  max: 30
});
```

本地开发可以使用内存限流；边缘部署应改用基于 KV 的共享限流。

## 长对话与检索上下文

默认 Ask AI 面板保留可见对话，但每次请求只携带符合服务端消息数量、文本长度和 UTF-8 字节预算的最近历史。当前问题单独发送，避免重复计入。Workers AI 会收到当前语言和内容范围内检索到的正文片段及来源链接。

KV 限流器的存储 TTL 最少为 60 秒，以满足 Cloudflare KV 的要求；限流窗口仍按配置的 `resetAt` 判断。例如 10 秒窗口不会因为存储 TTL 而变成 60 秒。KV 的最终一致性意味着它适合近似限流，需要严格并发配额时应使用具备原子操作的存储。
