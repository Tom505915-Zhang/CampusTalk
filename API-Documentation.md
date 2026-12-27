# Personal AI — 前后端接口规范

AIY HACK LEAGUE 2027

文档版本：v0.1.0
文档状态：Draft
基础框架：Codex.cpp
适用范围：比赛 MVP

## 1. 引用项目

| 项目 | GitHub 仓库 | 用途 |
| --- | --- | --- |
| Codex.cpp | [Tom505915-Zhang/Codex.cpp](https://github.com/Tom505915-Zhang/Codex.cpp) | 核心 Agent 与后端基础框架 |
| MSH | [turtlelnc/MES-Homework](https://github.com/turtlelnc/MES-Homework) | 校园作业与学情分析 |
| MC | [turtlelnc/MES-MoralScore](https://github.com/turtlelnc/MES-MoralScore) | 校园德育量化管理 |

Codex.cpp 相关参考：

[项目 README](https://github.com/Tom505915-Zhang/Codex.cpp/blob/main/README.md)

- 		[Plugin 开发指南](https://github.com/Tom505915-Zhang/Codex.cpp/blob/main/docs/PLUGIN.md)
- 		[团队通信协议](https://github.com/Tom505915-Zhang/Codex.cpp/blob/main/docs/TEAM_PROTOCOL.md)

正式开发前应固定各引用仓库的 Commit SHA，并记录实际引入的第三方依赖及许可证。

## 2. 系统架构

```text
Frontend
   |
   | HTTP REST API + SSE
   |
Personal AI Gateway
   |
   +-- Codex.cpp Agent Engine
   |     +-- Model Provider
   |     +-- Tool Registry
   |     +-- Task Execution
   |     +-- Approval System
   |
   +-- Personal Intelligence
   |     +-- Schema Registry
   |     +-- Fact Management
   |     +-- Persistent State
   |
   +-- Business Adapters
         +-- MSH
         +-- MC
         +-- Future Extensions
```

前端只与 Personal AI Gateway 通信，不直接访问模型服务、数据库及校园业务系统。

本规范定义的是 Personal AI 新增的统一接口，不代表 Codex.cpp、MSH 或 MC 已经实现全部同名接口。

## 3. 通信规范

| 项目 | 约定 |
| --- | --- |
| 通信协议 | HTTP/HTTPS |
| 实时通信 | SSE |
| 数据格式 | JSON |
| 字符编码 | UTF-8 |
| API 路径前缀 | /api/v1 |
| 时间格式 | ISO 8601 UTC |
| 资源 ID | 不透明字符串 |
| 身份认证 | HttpOnly Session Cookie |
| 接口版本 | URL 版本控制 |

生产环境必须使用 HTTPS。

所有修改状态的请求必须进行身份认证、权限校验及 CSRF 防护。

模型 API Key 仅允许保存在后端。

### 3.1 成功响应

```json
{
 "ok": true,
 "request_id": "req_001",
 "data": {}
}
```

### 3.2 失败响应

```json
{
 "ok": false,
 "request_id": "req_001",
 "error": {
   "code": "PERMISSION_DENIED",
   "message": "没有执行该操作的权限",
   "retryable": false
 }
}
```

HTTP 状态码必须与实际处理结果一致，不允许所有请求统一返回 HTTP 200。

SSE 和文件下载不使用上述 JSON 响应包装。

## 4. 核心接口清单

以下路径均相对于 /api/v1。

### 4.1 系统与用户

| Method | Endpoint | 功能 |
| --- | --- | --- |
| GET | /health | 服务健康检查 |
| GET | /capabilities | 获取服务支持的能力 |
| POST | /auth/login | 用户登录 |
| POST | /auth/logout | 用户退出 |
| GET | /auth/me | 获取当前用户与权限 |

### 4.2 会话管理

| Method | Endpoint | 功能 |
| --- | --- | --- |
| GET | /sessions | 获取会话列表 |
| POST | /sessions | 创建会话 |
| GET | /sessions/{id} | 获取会话信息 |
| PATCH | /sessions/{id} | 修改会话标题 |
| DELETE | /sessions/{id} | 删除会话 |
| GET | /sessions/{id}/messages | 获取历史消息 |
| POST | /sessions/{id}/messages | 提交用户消息 |

### 4.3 Agent 任务

| Method | Endpoint | 功能 |
| --- | --- | --- |
| GET | /tasks | 获取任务列表 |
| GET | /tasks/{id} | 获取任务状态 |
| GET | /tasks/{id}/events | 订阅任务事件流 |
| POST | /tasks/{id}/cancel | 请求停止任务 |
| GET | /tasks/{id}/approvals | 获取待审批操作 |
| POST | /approvals/{id}/decision | 提交审批决定 |
| POST | /clarifications/{id}/answer | 回答 Agent 澄清问题 |

### 4.4 模型与工具

| Method | Endpoint | 功能 |
| --- | --- | --- |
| GET | /models | 获取可用模型 |
| GET | /tools | 获取授权工具 |
| GET | /tools/{id} | 获取工具定义 |
| GET | /integrations | 获取业务系统连接状态 |

### 4.5 Personal Intelligence

| Method | Endpoint | 功能 |
| --- | --- | --- |
| GET | /spaces | 获取信息空间 |
| POST | /spaces | 创建信息空间 |
| GET | /spaces/{id} | 获取空间详情 |
| GET | /spaces/{id}/schemas | 获取动态 Schema |
| GET | /spaces/{id}/records | 获取结构化记录 |
| GET | /spaces/{id}/views | 获取可视化视图 |
| GET | /views/{id} | 获取视图定义 |
| GET | /views/{id}/data | 获取视图数据 |
| POST | /views/{id}/actions | 提交用户交互操作 |
| GET | /spaces/{id}/pending | 获取待确认事实 |
| POST | /facts/{id}/resolve | 提交事实确认或更正 |

### 4.6 文件管理

| Method | Endpoint | 功能 |
| --- | --- | --- |
| POST | /files | 上传文件 |
| GET | /files/{id} | 获取文件元数据 |
| GET | /files/{id}/content | 下载授权文件 |
| DELETE | /files/{id} | 删除允许删除的文件 |

上传采用 multipart/form-data，其他请求默认采用 JSON。

## 5. 消息提交与 Agent 执行

### 5.1 提交消息

```text
POST /api/v1/sessions/{id}/messages
```

请求：

```json
{
 "client_message_id": "cm_001",
 "content": "分析最近三周的数学作业情况",
 "attachments": [],
 "model_id": "deepseek-flash",
 "reasoning_effort": null
}
```

响应：HTTP 202 Accepted

```json
{
 "ok": true,
 "request_id": "req_001",
 "data": {
   "message_id": "msg_001",
   "task_id": "task_001",
   "status": "queued"
 }
}
```

client_message_id 用于防止网络重试造成重复提交。同一用户、同一会话、同一 ID 的相同请求必须返回原任务；内容不一致时返回 HTTP 409。

模型 ID 与推理强度必须由后端能力列表提供，前端不得硬编码。

### 5.2 任务状态

| 状态 | 含义 |
| --- | --- |
| queued | 等待执行 |
| running | 正在执行 |
| waiting_approval | 等待用户审批 |
| waiting_input | 等待用户补充信息 |
| cancelling | 正在停止 |
| completed | 已完成 |
| failed | 执行失败 |
| cancelled | 已停止 |
| interrupted | 意外中断 |

任务状态以服务端为准。

停止任务不代表已经执行的外部业务操作被撤销。

服务器重启后，不允许自动重放结果未知的写入操作。

## 6. SSE 实时事件协议

```text
GET /api/v1/tasks/{id}/events
```

响应类型：

```text
Content-Type: text/event-stream
```

事件示例：

```text
id: 12
event: tool.started
data: {"task_id":"task_001","seq":12,"payload":{"call_id":"call_001","tool_id":"msh.analytics.query"}}
```

统一事件结构：

```json
{
 "task_id": "task_001",
 "seq": 12,
 "timestamp": "2026-12-27T02:00:00Z",
 "payload": {}
}
```

### 6.1 事件类型

| Event | Payload 核心字段 |
| --- | --- |
| task.status | status |
| message.delta | message_id, delta |
| message.completed | message_id, content |
| plan.updated | steps |
| tool.started | call_id, tool_id, summary |
| tool.completed | call_id, result |
| tool.failed | call_id, error |
| approval.required | approval_id, operation |
| clarification.required | clarification_id, question |
| schema.updated | space_id, schema_id, version |
| facts.updated | space_id, revision |
| view.updated | view_id, revision |
| task.completed | result |
| task.failed | error |
| task.cancelled | reason |
| task.interrupted | reason |

前端通过事件驱动更新界面，不根据模型文本猜测任务状态。

事件序号在同一任务内单调递增。客户端断线后使用 Last-Event-ID 恢复，并按任务 ID 与序号去重。

如果历史事件已经过期，后端返回 HTTP 410，前端重新获取任务快照及相关资源后恢复订阅。

允许展示任务计划、工具调用及执行摘要，不要求暴露模型内部推理内容。

## 7. Tool Calling 与业务适配

### 7.1 工具定义

```json
{
 "id": "msh.analytics.query",
 "name": "查询学情分析",
 "description": "获取授权范围内的学情统计",
 "integration": "msh",
 "input_schema": {
   "type": "object",
   "properties": {
     "class_id": {
       "type": "string"
     },
     "subject": {
       "type": "string"
     }
   },
   "required": ["class_id", "subject"]
 },
 "risk": "read",
 "requires_approval": false
}
```

工具参数使用 JSON Schema 定义。

工具风险类型：

- 		read：读取数据。
- 		write：修改数据。
- 		high_risk：高影响或不可逆操作。

工具的风险等级及审批要求由后端确定，不能由模型自行降低。

### 7.2 MSH 适配器

引用仓库：[MES-Homework](https://github.com/turtlelnc/MES-Homework)

拟提供以下逻辑工具：

| Tool ID | 功能 |
| --- | --- |
| msh.homework.list | 查询作业 |
| msh.analytics.query | 查询学情统计 |
| msh.knowledge.query | 查询知识点掌握情况 |
| msh.review.list | 查询待复核作业 |
| msh.report.generate | 生成分析报告草稿 |

### 7.3 MC 适配器

引用仓库：[MES-MoralScore](https://github.com/turtlelnc/MES-MoralScore)

拟提供以下逻辑工具：

| Tool ID | 功能 |
| --- | --- |
| mc.students.query | 查询授权学生信息 |
| mc.scores.query | 查询积分记录 |
| mc.rules.query | 查询已发布评分规则 |
| mc.scores.propose | 生成记分操作草稿 |
| mc.scores.commit | 提交经审批的记分操作 |
| mc.reports.query | 查询成长报告 |

以上 Tool ID 是 Personal AI 统一适配层的命名，不是原仓库现有 HTTP 路由。

MSH 与 MC 保留各自的权限、业务校验及数据所有权。

AI 不得直接修改其数据库，不得绕过教师复核、德育规则或积分账本机制。

## 8. 用户审批机制

审批事件示例：

```json
{
 "approval_id": "apr_001",
 "operation": {
   "tool_id": "mc.scores.commit",
   "summary": "提交一条德育积分记录",
   "arguments": {
     "student_id": "stu_001",
     "rule_id": "rule_001",
     "rule_version": 3,
     "reason": "教师已核实的行为记录"
   }
 },
 "operation_hash": "sha256:...",
 "expires_at": "2026-12-27T02:10:00Z"
}
POST /api/v1/approvals/{id}/decision
{
 "decision": "approve",
 "operation_hash": "sha256:..."
}
```

decision 支持 approve 和 reject。

审批必须绑定具体操作及参数摘要。参数发生变化时，原审批失效。

审批通过不等于业务执行成功。最终结果由业务系统返回，并通过 SSE 通知前端。

后端执行前必须再次验证用户权限、规则版本及业务状态。

## 9. Personal Intelligence 数据协议

Personal Intelligence 不预定义具体校园业务 Schema，而是通过统一的元数据协议支持动态结构。

### 9.1 Schema 定义

```json
{
 "id": "schema_001",
 "space_id": "space_001",
 "name": "复习计划",
 "description": "记录知识点及其复习安排",
 "version": 1,
 "fields": [
   {
     "id": "field_001",
     "key": "topic",
     "label": "知识点",
     "type": "string",
     "required": true
   },
   {
     "id": "field_002",
     "key": "review_date",
     "label": "复习日期",
     "type": "date",
     "required": false
   }
 ]
}
```

MVP 支持字段类型：

string、integer、number、boolean、date、datetime、enum、reference。

字段 ID 应保持稳定。Schema 变化必须增加版本，不允许静默改变已有字段的业务语义。

### 9.2 事实结构

```json
{
 "id": "fact_001",
 "subject_id": "record_001",
 "field_id": "field_001",
 "value": "二次函数",
 "kind": "fact",
 "status": "confirmed",
 "schema_version": 1,
 "revision": 1,
 "dependencies": [],
 "evidence": [
   {
     "source_type": "user_message",
     "source_id": "msg_001"
   }
 ]
}
```

kind：

- 		fact：有证据支持的事实。
- 		inference：基于证据的推断。
- 		plan：计划或预期行为。

status：

```text
		confirmed
		pending
		conflicted
		superseded
```

确认状态不代表推断已成为客观事实。

后端支持事实级提交、证据校验及关联补全。前端应明确区分已确认事实、待确认信息和 AI 推断。

### 9.3 用户确认与更正

```text
POST /api/v1/facts/{id}/resolve
{
 "decision": "correct",
 "expected_revision": 1,
 "value": "一元二次方程",
 "reason": "用户核实后的更正"
}
```

支持 confirm、reject、correct。

后端必须保留原始记录、更正依据和历史版本。涉及事实主体或关联的更正应重新验证相关依赖。

## 10. 动态界面协议

前端不为每种业务数据单独开发页面，而是根据后端返回的结构化视图定义进行渲染。

### 10.1 View 定义

```json
{
 "id": "view_001",
 "space_id": "space_001",
 "type": "table",
 "title": "数学复习计划",
 "schema_id": "schema_001",
 "schema_version": 1,
 "revision": 1,
 "columns": [
   {
     "field_id": "field_001",
     "label": "知识点"
   },
   {
     "field_id": "field_002",
     "label": "复习日期"
   }
 ],
 "actions": [
   {
     "id": "edit_record",
     "label": "编辑记录",
     "requires_approval": false
   }
 ]
}
```

### 10.2 MVP 支持组件

| Type | 功能 |
| --- | --- |
| text | 文本与 Markdown |
| table | 动态数据表格 |
| chart | 折线图、柱状图、饼图 |
| form | 动态表单 |
| metric | 数值指标 |
| list | 结构化列表 |
| timeline | 时间线 |
| task_progress | 任务执行状态 |

前端通过组件注册机制支持扩展。

不允许后端或模型直接发送任意 JavaScript、可执行 HTML 或 SQL 作为界面定义。

未知组件类型必须安全降级，不得导致整个界面崩溃。

### 10.3 界面交互

```text
POST /api/v1/views/{id}/actions
{
 "action_id": "edit_record",
 "client_action_id": "ca_001",
 "expected_revision": 1,
 "record_id": "record_001",
 "arguments": {
   "field_002": "2027-01-05"
 }
}
```

后端验证操作是否合法，必要时创建 Agent 任务或发起审批。

界面定义中的 requires_approval 仅供展示，实际审批策略由后端执行。

## 11. 分页与并发控制

列表接口统一支持：

- 		limit：默认 50，最大 100。
- 		cursor：不透明分页游标。

列表响应的 data 结构：

```json
{
 "items": [],
 "next_cursor": null
}
```

修改资源时使用 expected_revision 进行乐观并发控制。

写入冲突返回 HTTP 409，客户端重新获取最新数据，不得自动覆盖其他用户的修改。

涉及外部业务写入的操作必须具备幂等保护；若外部系统无法保证幂等，执行结果不明时必须进入人工核实流程。

## 12. 错误码

| HTTP | Error Code | 含义 |
| --- | --- | --- |
| 400 | INVALID_REQUEST | 请求格式错误 |
| 401 | UNAUTHENTICATED | 未登录或会话失效 |
| 403 | PERMISSION_DENIED | 权限不足 |
| 404 | NOT_FOUND | 资源不存在或不可访问 |
| 409 | CONFLICT | 资源版本或请求冲突 |
| 410 | EVENT_HISTORY_EXPIRED | 事件历史已过期 |
| 422 | VALIDATION_FAILED | 数据校验失败 |
| 429 | RATE_LIMITED | 请求频率超限 |
| 500 | INTERNAL_ERROR | 内部错误 |
| 502 | PROVIDER_ERROR | 模型或业务服务异常 |
| 503 | SERVICE_UNAVAILABLE | 服务暂不可用 |
| 504 | TIMEOUT | 执行超时 |

错误信息不得包含 API Key、内部数据库路径、未授权学生信息或其他敏感数据。

## 13. 前后端职责划分

前端

- 		工作台与会话界面。
- 		SSE 事件接收、恢复及去重。
- 		动态组件渲染。
- 		工具调用及任务状态展示。
- 		审批与澄清交互。
- 		信息空间、表格及图表展示。
- 		错误处理与响应式布局。

后端

- 		Codex.cpp Agent 框架适配。
- 		模型提供商管理。
- 		Tool Registry 与工具执行。
- 		MSH、MC 业务适配器。
- 		任务生命周期及事件管理。
- 		Schema Registry 与事实持久化。
- 		身份认证、权限、审批及审计。
- 		数据校验、并发控制与异常恢复。

共同维护

- 		OpenAPI 接口定义。
- 		JSON Schema 数据契约。
- 		SSE 事件协议。
- 		Mock 数据及接口测试。
- 		版本变更记录。

## 14. 安全与教育数据约束

Codex.cpp 原有的可信团队权限模型不能直接视为校园多租户安全模型。

Personal AI 必须额外实现学校、班级及用户的数据访问范围控制。

- 		禁止普通校园用户访问通用 Shell、任意文件系统或任意网络工具。
- 		学生身份及业务数据必须经过授权校验。
- 		发送至外部模型的数据应进行必要的最小化与脱敏。
- 		德育积分不得直接用于推断学生人格或品德。
- 		AI 学情推断不得直接替代教师评价。
- 		高影响业务写入必须经过人工审批及原业务系统验证。
- 		关键操作必须记录操作者、时间、目标、参数及执行结果。

比赛演示默认使用虚构学生及校园数据。

## 15. 开发与联调约定

建议建立共享接口目录：

```text
contracts/
   openapi.yaml
   events.schema.json
   view.schema.json
   facts.schema.json
   tool.schema.json
   examples/
   mocks/
   CHANGELOG.md
```

前端可以基于 Mock Server 独立开发，后端可以通过接口测试独立验证。

双方不得未经沟通修改已冻结的接口字段、事件类型及状态语义。

新增可选字段属于兼容性变更；删除字段、修改字段类型或改变已有语义属于破坏性变更。

## 16. MVP 联调验收标准

- 		用户能够创建会话并发送消息。
- 		前端能够实时展示 Agent 执行状态。
- 		SSE 断线恢复不会重复展示消息或工具结果。
- 		Agent 能够通过适配器查询 MSH、MC 数据。
- 		高影响操作未经审批不得执行。
- 		用户能够通过自然语言创建动态信息空间。
- 		前端能够根据 Schema 和 View 定义生成可交互表格。
- 		待确认事实不会被错误展示为确定事实。
- 		重启后能够恢复持久化信息。
- 		越权请求、重复提交及版本冲突得到正确处理。

## 17. 待确认事项

- 		Codex.cpp 基线 Commit SHA。
- 		原有 Agent 接口与新增 Gateway 的具体映射。
- 		MSH、MC 实际 HTTP 路由与认证适配方式。
- 		校园统一身份认证方案。
- 		前端技术栈。
- 		数据库与部署方式。
- 		各模块开发负责人。

本文件为 v0.1.0 接口设计草案，经项目成员共同审核后冻结为正式开发契约。
