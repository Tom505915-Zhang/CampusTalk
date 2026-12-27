import { useState } from "react";
import { LayoutDashboard, Layers3, NotebookText } from "lucide-react";
import { schema, view, row, fact, type Fact } from "./protocol";
import { key, list } from "./api";
import { useData, Load } from "./hooks";
import { Queue, Review } from "./Review";
import { Block } from "./Views";
export type Live = {
  version: number;
  refresh: () => void;
  track: (id: string) => void;
};
export function Space({ id, ...live }: Live & { id: string }) {
  const [tab, show] = useState("空间概览"),
    [selected, inspect] = useState<Fact>(),
    [pendingOnly, filter] = useState(false);
  const url = "/spaces/" + key(id);
  const { data, error } = useData(url, live.version, async (signal) => {
    const [schemas, views, records, pending] = await Promise.all([
      list(url + "/schemas", schema, signal),
      list(url + "/views", view, signal),
      list(url + "/records", row, signal),
      list(url + "/pending", fact, signal),
    ]);
    return {
      schemas: schemas.filter((s) => s.space_id === id),
      views: views.filter((v) => v.space_id === id),
      records,
      pending: pending.filter(
        (f) => f.status === "pending" || f.status === "conflicted",
      ),
    };
  });
  if (!data) return <Load error={error} retry={live.refresh} />;
  const { schemas, views, records, pending } = data;
  const field = (f: Fact) =>
    schemas
      .filter((s) => s.version === f.schema_version)
      .flatMap((s) => s.fields)
      .find((x) => x.id === f.field_id);
  const label = (f: Fact) => field(f)?.label ?? f.field_id;
  const facts = [
    ...new Map(
      [...records.flatMap((r) => r.facts), ...pending].map((f) => [f.id, f]),
    ).values(),
  ];
  const unresolved = facts.filter((f) =>
    ["pending", "conflicted"].includes(f.status),
  );
  const block = (v: (typeof views)[number], index: number) => (
    <Block
      key={v.id}
      definition={v}
      index={index}
      inspect={inspect}
      schemas={schemas}
      {...live}
    />
  );
  const metrics = views.filter((v) => v.type === "metric");
  const current = facts.find((f) => f.id === selected?.id);
  return (
    <>
      <div className="tabs">
        {(
          [
            ["空间概览", LayoutDashboard],
            ["数据视图", Layers3],
            ["信息与证据", NotebookText],
          ] as const
        ).map(([name, I]) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => {
              show(name);
              filter(false);
            }}
          >
            <I />
            {name}
          </button>
        ))}
      </div>
      {tab === "信息与证据" ? (
        <>
          <label className="check">
            <input
              type="checkbox"
              checked={pendingOnly}
              onChange={(e) => filter(e.target.checked)}
            />
            只看待处理信息
          </label>
          <Queue
            items={pendingOnly ? unresolved : facts}
            inspect={inspect}
            label={label}
          />
          {schemas.map((s) => (
            <details key={s.id + s.version}>
              <summary>
                {s.name} · v{s.version}
              </summary>
              {s.fields.map((f) => (
                <p key={f.id}>
                  {f.label} · {f.type} {f.required ? "必填" : ""}
                </p>
              ))}
            </details>
          ))}
        </>
      ) : !views.length && !pending.length ? (
        <p>空间里还没有视图。向 AI 描述你想跟踪的内容。</p>
      ) : (
        <>
          {!!metrics.length && (
            <div className="metrics">{metrics.map(block)}</div>
          )}
          <div
            className={
              "grid " +
              (tab !== "空间概览" || !views.some((v) => v.type === "chart")
                ? "single"
                : "")
            }
          >
            {views.filter((v) => v.type === "chart").map(block)}
            {tab === "空间概览" && (
              <Queue
                items={pending}
                inspect={inspect}
                label={label}
                all={() => {
                  show("信息与证据");
                  filter(true);
                }}
              />
            )}
            {views
              .filter((v) => !["chart", "metric"].includes(v.type))
              .map(block)}
          </div>
        </>
      )}
      {selected &&
        (current && current.revision !== selected.revision ? (
          <div role="alert">
            版本冲突，请重新打开最新记录。
            <button onClick={() => inspect(undefined)}>关闭</button>
          </div>
        ) : (
          <Review
            f={selected}
            label={label(selected)}
            field={field(selected)}
            close={() => inspect(undefined)}
            refresh={live.refresh}
          />
        ))}
    </>
  );
}
