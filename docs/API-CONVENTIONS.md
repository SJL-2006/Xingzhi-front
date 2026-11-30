# 接口约定（API Conventions）

> 本文档定义了 Xingzhi-front 项目的接口层设计规范。
> 所有开发者在新增或修改接口调用时，必须遵守以下 6 条核心守则。

---

## 📂 文件结构

```
src/api/
├── endpoints.ts       ← 全站唯一 URL 出处（禁止裸 '/api'）
├── client.ts          ← 统一 fetch 封装 + ApiError 归一
├── auth.ts            ← 按领域拆分
├── glucose.ts
├── ecg.ts
├── risk.ts
├── alerts.ts
└── feedback.ts

src/types/api.ts       ← 所有接口契约类型（字段名跟文档对齐，禁止臆造）
```

---

## 🧩 模板 1：新增接口端点（endpoints.ts）

```typescript
// ✅ 正确：用 EP 对象集中管理
export const EP = {
  // ...
  // 血糖新线（FastAPI 原生 /api 前缀）
  glucoseUpload: modern('/api/v1/glucose/upload'),
  glucoseList:   modern('/api/v1/glucose/list'),
  glucoseStats:  (days: number) => modern(`/api/v1/glucose/stats?days=${days}`),

  // Django 旧线
  logout: LEGACY_PREFIX + '/auth/logout',
  // ...
};

// ❌ 禁止：业务代码里出现裸 '/api/xxx'
// const url = '/api/v1/glucose/upload';  // BAD
```

---

## 🧩 模板 2：新增接口函数（api/xxx.ts）

```typescript
import { http } from './client';       // 唯一请求入口
import { EP } from './endpoints';     // 唯一 URL 来源
import type { XxxResponse, XxxPayload } from '@/types/api';  // 唯一类型来源

// 领域对象，跟后端路由一一对应
export const xxxApi = {
  // GET 列表
  list: () => http.get<XxxResponse>(EP.xxxList),

  // GET 带查询参数
  detail: (id: number) => http.get<XxxResponse>(EP.xxxDetail(id)),

  // POST 创建
  create: (payload: XxxPayload) => http.post<XxxResponse>(EP.xxxCreate, payload),

  // PUT 更新
  update: (id: number, patch: Partial<XxxPayload>) =>
    http.put<XxxResponse>(EP.xxxUpdate(id), patch),

  // DELETE
  remove: (id: number) => http.delete<void>(EP.xxxDelete(id)),
};
```

---

## 🧩 模板 3：新增契约类型（types/api.ts）

```typescript
// ✅ 正确：字段名来自后端文档/源码，中文注释标明"对应文档 x.x 节"
export interface XxxResponse {
  status: 'ok' | 'error';          // 接口文档 5.1 节
  data: XxxData[];                 // 接口文档 5.1 节
  disclaimer?: string;              // 合规声明，原样展示给用户
  timestamp: string;               // ISO 8601
}

export interface XxxData {
  id: number;
  value: number;
  unit: 'mmol/L' | 'mg/dL';
  recorded_at: string;             // ISO 8601
}

// ❌ 禁止：臆造字段名、跟后端不一致的别名
// export interface XxxData {
//   recordId: number;              // BAD：后端叫 id
//   glucoseVal: number;             // BAD：后端叫 value
// }
```

---

## 🧩 模板 4：调用接口（组件 / Hook）

```typescript
import { useQuery, useMutation } from '@tanstack/react-query';
import { glucoseApi } from '@/api/glucose';
import { errorMessage } from '@/api/client';

// ✅ 查询
const { data, isLoading, error } = useQuery({
  queryKey: ['glucose', 'history'],
  queryFn: () => glucoseApi.history(),
});

// ✅ 变更 + 错误展示
const upload = useMutation({
  mutationFn: (payload: UploadPayload) => ecgApi.upload(payload),
  onError: (err) => {
    // 用服务端文案，禁止 hardcode "上传失败"
    toast.error(errorMessage(err));
  },
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['ecg'] });
  },
});

// ❌ 禁止：乐观更新（必须等服务端确认）
// onMutate: () => { tempList.push(newItem); }  // BAD

// ❌ 禁止：忽略错误
// const data = glucoseApi.history();  // 没有错误处理
```

---

## 🧩 模板 5：acceptStatus 业务结果（特殊）

```typescript
// 心电上传 422 是业务结果（质量差但数据有效），需要解析而不是抛错
const result = await http.post<EcgUploadResult>(
  EP.ecgUpload,
  payload,
  { acceptStatus: [422] },   // 允许非 2xx 但 body 是业务结果的状态码
);
```

---

## 🔒 6 条核心守则

| # | 守则 | 实现方式 | 守则编号 |
|---|------|---------|---------|
| 1 | **URL 唯一来源** | 全项目 `EP` 对象，grep 裸 `/api` 能 CI fail | 6.1 |
| 2 | **错误归一** | `ApiError.kind` 7 种枚举 + `errorMessage()` 统一出口 | 6.2 |
| 3 | **401 只跳一次** | `unauthorizedHandler` + `handlingUnauthorized` 锁 | 16.2 |
| 4 | **禁止乐观更新** | 等 mutation `onSuccess` 后 `invalidateQueries` | 5.3 |
| 5 | **类型跟后端对齐** | `src/types/api.ts` 注释标明文档章节 | 15.2 |
| 6 | **合规强制** | 风险旁必须有 `disclaimer` + 未校准徽标 | — |

### ApiFailKind 枚举

```typescript
export type ApiFailKind =
  | 'auth'        // 401 未登录
  | 'forbidden'   // 403 无权限
  | 'notfound'    // 404 不存在
  | 'throttle'    // 429 限流
  | 'server'      // 5xx 服务端
  | 'validation'  // 4xx 参数校验
  | 'network';    // 网络断开
```

---

## 📋 新增接口检查清单

- [ ] `endpoints.ts` 加了 `EP.xxx` 条目
- [ ] `api/xxx.ts` 用 `http` 封装，返回 `Promise<T>`
- [ ] `types/api.ts` 加了契约类型，字段名跟后端一致
- [ ] 组件用 TanStack Query 调用，有 `onError` 处理
- [ ] 不用裸 `/api` 字符串（`grep -r "'/api" src/` 应无结果）
- [ ] 不做乐观更新
- [ ] 服务端 `disclaimer` 字段原样展示

---

## ⚠️ 常见坑

### 坑 1：FastAPI 新线前缀
新线 FastAPI 路由本身带 `/api`，nginx 补丁上线前浏览器需写成 `/api/api/xxx`。
**统一用 `modern()` 函数**，不要手写路径。

```typescript
// ✅
glucoseUpload: modern('/api/v1/glucose/upload'),

// ❌ 补丁会漏：补丁上线后需要逐处改
glucoseUpload: '/api/api/v1/glucose/upload',
```

### 坑 2：Django CSRF
Django 写请求（POST/PUT/DELETE）会自动注入 `X-CSRFToken`，不要在业务层手动处理。
如果遇到 403 Forbidden，调用 `ensureCsrf()` 或检查 cookie 是否下发。

### 坑 3：302 登录失效
Django 未登录会 302 到 `/login/`，fetch 跟随后得到 HTML（HTTP 200）。
`client.ts` 已统一处理：识别 HTML 响应 → 视为登录失效 → 跳登录页（只跳一次）。

### 坑 4：业务失败的 HTTP 200
血糖旧线接口 HTTP 200 也可能是业务失败（`status: "error"`）。
**前端必须检查 `status` 字段**，不要直接当成成功。
