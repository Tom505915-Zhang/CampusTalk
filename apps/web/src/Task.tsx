import { useState, useEffect, useRef } from "react";
import { z } from "zod";
import { Activity } from "lucide-react";
import {
  approval,
  clarification,
  id,
  states,
  status,
  task,
  type Task,
} from "./protocol";
import { request, key, list, stream, GatewayError, type Packet } from "./api";
import { useWrite, Load, useData } from "./hooks";
const end = ["completed", "cancelled", "failed", "interrupted"];
const terminal = new Map(end.map((s) => ["task." + s, s]));
const names = new Map(
  Object.entries({
    "tool.started": "调用工具",
    "tool.completed": "工具返回",
    "tool.failed": "工具失败",
    "plan.updated": "任务计划",
    "schema.updated": "结构已更新",
    "view.updated": "视图已更新",
    "facts.updated": "信息已更新",
    "task.failed": "任务失败",
    "task.interrupted": "任务中断",
    "task.cancelled": "任务停止",
    "task.completed": "任务结果",
  }),
);
const content = z.object({ message_id: id, content: z.string() });
const delta = z.object({ message_id: id, delta: z.string() });
function eventLabel(p: Packet) {
  const x = p.payload;
  const result = id.safeParse(
    x.tool_id ?? x.view_id ?? x.space_id ?? x.call_id,
  );
  return result.success ? result.data : "";
}
function show(value: unknown) {
  return typeof value === "string" ? value : JSON.stringify(value, null, 2);
}
export function TaskPanel({
  initial,
  refresh,
}: {
  initial: Task;
  refresh: () => void;
}) {
  const [snapshot, set] = useState(initial),
    [events, add] = useState<Packet[]>([]),
    [connection, warn] = useState(""),
    [attempt, retry] = useState(0);
  const [submitted, mark] = useState<string[]>([]);
  const [answer, type] = useState("");
  const { run, busy, error } = useWrite(refresh);
  const path = "/tasks/" + key(initial.id);
  const cursor = useRef(-1);
  const done = end.includes(snapshot.status);
  const [approvalEpoch, reloadApprovals] = useState(0);
  const approvals = useData(
    path + snapshot.status,
    attempt + approvalEpoch,
    (signal) =>
      snapshot.status === "waiting_approval"
        ? list(path + "/approvals", approval, signal)
        : Promise.resolve([]),
  );
  useEffect(() => {
    if (
      end.includes(initial.status) ||
      (initial.last_seq !== undefined && initial.last_seq >= cursor.current)
    )
      set(initial);
  }, [initial]);
  useEffect(() => {
    if (done) return;
    const control = new AbortController(),
      { signal } = control;
    let timer: number | undefined;
    function receive(p: Packet) {
      if (signal.aborted || p.seq <= cursor.current) return;
      cursor.current = p.seq;
      warn("");
      const x = p.payload;
      const s = status.safeParse(
        p.event === "task.status" ? x.status : terminal.get(p.event),
      );
      if (s.success) {
        set((t) => ({ ...t, status: s.data }));
        if (end.includes(s.data)) {
          control.abort();
          refresh();
        }
      }
      if (p.event === "approval.required" && approval.safeParse(x).success) {
        set((t) => ({ ...t, status: "waiting_approval" }));
        reloadApprovals((n) => n + 1);
      }
      const q = clarification.safeParse(x);
      if (p.event === "clarification.required" && q.success)
        set((t) => ({ ...t, status: "waiting_input", clarification: q.data }));
      if (
        [
          "schema.updated",
          "facts.updated",
          "view.updated",
          "message.completed",
        ].includes(p.event)
      )
        refresh();
      if (p.event === "message.delta") {
        const part = delta.safeParse(x);
        if (part.success)
          add((prev) => {
            const tail = prev.at(-1);
            if (
              tail?.event !== p.event ||
              tail.payload.message_id !== part.data.message_id
            )
              return [...prev, p];
            return [
              ...prev.slice(0, -1),
              {
                ...p,
                payload: {
                  ...x,
                  delta: String(tail.payload.delta) + part.data.delta,
                },
              },
            ];
          });
      } else if (names.has(p.event) || p.event === "message.completed")
        add((prev) => [...prev, p]);
    }
    async function connect() {
      try {
        await stream(initial.id, cursor.current, signal, receive);
      } catch (e) {
        if (signal.aborted) return;
        if (e instanceof GatewayError && e.status === 410) {
          try {
            const next = await request(path, task, undefined, "GET", signal);
            if (signal.aborted || next.id !== initial.id) return;
            cursor.current = next.last_seq ?? -1;
            set(next);
            add([]);
            refresh();
            if (end.includes(next.status)) return;
          } catch {
            warn("任务快照不可用");
          }
        } else if (
          e instanceof GatewayError &&
          [401, 403, 404].includes(e.status)
        ) {
          warn("无法订阅任务");
          return;
        }
      }
      if (!signal.aborted) {
        warn("事件流中断，正在重连…");
        timer = window.setTimeout(connect, 1800);
      }
    }
    void connect();
    return () => {
      control.abort();
      clearTimeout(timer);
    };
  }, [initial.id, done, refresh, attempt, path]);
  const partial = new Map<string, string>();
  for (const p of events) {
    const d = delta.safeParse(p.payload),
      m = content.safeParse(p.payload);
    if (p.event === "message.delta" && d.success)
      partial.set(
        d.data.message_id,
        (partial.get(d.data.message_id) ?? "") + d.data.delta,
      );
    if (p.event === "message.completed" && m.success)
      partial.delete(m.data.message_id);
  }

  const requests = approvals.data ?? [];
  const q = snapshot.clarification;
  return (
    <section className="task">
      <header>
        <h3>
          <Activity />
          {states[snapshot.status]} <small>{snapshot.id}</small>
        </h3>
        {!done && (
          <button
            title="停止不会撤销已完成的业务操作"
            disabled={busy || snapshot.status === "cancelling"}
            onClick={() =>
              run(async () => {
                await request(path + "/cancel", z.object({}), {});
              })
            }
          >
            停止任务
          </button>
        )}
      </header>
      {!done && connection && (
        <p role="status">
          {connection}
          <button onClick={() => retry((n) => n + 1)}>重新连接</button>
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {events
        .filter((p) => names.has(p.event))
        .map((p) => (
          <details key={p.seq} open={p.event.endsWith("failed")}>
            <summary>
              {names.get(p.event)} · {eventLabel(p)}
            </summary>
            <pre>{show(p.payload)}</pre>
          </details>
        ))}
      {(snapshot.error != null || snapshot.result != null) && (
        <pre>{show(snapshot.error ?? snapshot.result)}</pre>
      )}
      {snapshot.status === "waiting_approval" && (
        <Load error={approvals.error} retry={() => retry((n) => n + 1)}>
          {requests.length ? (
            requests.map((a) => (
              <div key={a.approval_id}>
                <strong>{a.operation.summary}</strong>
                <p>
                  {a.operation.tool_id} · 到期{" "}
                  {new Date(a.expires_at).toLocaleString()}
                </p>
                <pre>{show(a.operation.arguments)}</pre>
                {submitted.includes(a.approval_id) && (
                  <p role="status">已提交决定，等待执行结果。</p>
                )}
                <footer>
                  {(["reject", "approve"] as const).map((d) => (
                    <button
                      key={d}
                      className={d === "approve" ? "primary" : "danger"}
                      disabled={
                        busy ||
                        submitted.includes(a.approval_id) ||
                        Date.parse(a.expires_at) <= Date.now()
                      }
                      onClick={() =>
                        run(async () => {
                          if (Date.parse(a.expires_at) <= Date.now())
                            throw new GatewayError(409, "审批已过期");
                          await request(
                            "/approvals/" + key(a.approval_id) + "/decision",
                            z.object({}),
                            { decision: d, operation_hash: a.operation_hash },
                          );
                          mark((old) => [...old, a.approval_id]);
                        })
                      }
                    >
                      {d === "approve" ? "批准操作" : "拒绝操作"}
                    </button>
                  ))}
                </footer>
              </div>
            ))
          ) : (
            <p>
              正在等待有效审批请求{" "}
              <button onClick={() => reloadApprovals((n) => n + 1)}>
                刷新审批
              </button>
            </p>
          )}
        </Load>
      )}
      {snapshot.status === "waiting_input" && !q && <p>正在等待补充问题…</p>}
      {snapshot.status === "waiting_input" && q && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await request(
                "/clarifications/" + key(q.clarification_id) + "/answer",
                z.object({}),
                { answer },
              );
              type("");
            });
          }}
        >
          <label>
            {q.question}
            <input
              required
              value={answer}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <button disabled={busy || !answer.trim()}>提交补充</button>
        </form>
      )}
      {[...partial.entries()].map(([k, v]) => (
        <p key={k}>{v}</p>
      ))}
    </section>
  );
}
