"use client";

import { useEffect, useMemo, useState } from "react";

import type { ProjectFilePayload, ProjectStructureNode, ProjectStructurePayload } from "../_lib/control-plane";
import { InlineLoading, InfoPill } from "./ui";

type ProjectStructureViewerProps = {
  projectId: string;
  initialStructure: ProjectStructurePayload | null;
};

function nodeTone(node: ProjectStructureNode, selected: boolean) {
  if (selected) {
    return "bg-sky-500/22 text-sky-100 ring-1 ring-sky-400/45";
  }
  if (node.type === "directory") {
    return "text-amber-200 hover:bg-white/8";
  }
  const extension = node.name.split(".").pop()?.toLowerCase() ?? "";
  if (["ts", "tsx", "js", "jsx"].includes(extension)) {
    return "text-sky-200 hover:bg-white/8";
  }
  if (["kt", "kts", "java"].includes(extension)) {
    return "text-emerald-200 hover:bg-white/8";
  }
  if (["json", "yaml", "yml", "toml"].includes(extension)) {
    return "text-orange-200 hover:bg-white/8";
  }
  if (["md", "txt"].includes(extension)) {
    return "text-violet-200 hover:bg-white/8";
  }
  if (["xml", "html", "css", "scss"].includes(extension)) {
    return "text-cyan-200 hover:bg-white/8";
  }
  return "text-slate-100 hover:bg-white/8";
}

function firstFilePath(nodes: ProjectStructureNode[]): string {
  for (const node of nodes) {
    if (node.type === "file") {
      return node.path;
    }
    if (node.children?.length) {
      const nested = firstFilePath(node.children);
      if (nested) {
        return nested;
      }
    }
  }
  return "";
}

function defaultExpandedPaths(nodes: ProjectStructureNode[], depth = 0): string[] {
  const expanded: string[] = [];
  for (const node of nodes) {
    if (node.type === "directory" && depth < 3) {
      expanded.push(node.path);
      if (node.children?.length) {
        expanded.push(...defaultExpandedPaths(node.children, depth + 1));
      }
    }
  }
  return expanded;
}

function TreeNode({
  node,
  level,
  expanded,
  selectedPath,
  onToggle,
  onSelect,
}: {
  node: ProjectStructureNode;
  level: number;
  expanded: Set<string>;
  selectedPath: string;
  onToggle: (path: string) => void;
  onSelect: (path: string) => void;
}) {
  const isDirectory = node.type === "directory";
  const isExpanded = expanded.has(node.path);
  const isSelected = !isDirectory && selectedPath === node.path;

  return (
    <div className="grid gap-1" key={node.path}>
      <button
        type="button"
        onClick={() => (isDirectory ? onToggle(node.path) : onSelect(node.path))}
        className={[
          "flex w-full items-center justify-between rounded-[0.7rem] px-3 py-2 text-left text-[13px] transition",
          nodeTone(node, isSelected),
        ].join(" ")}
        style={{ paddingLeft: `${0.75 + level * 0.85}rem` }}
      >
        <span className="truncate font-['Courier_New',monospace]">
          {isDirectory ? (isExpanded ? "v " : "> ") : "- "}
          {node.name}
        </span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-white/45">{isDirectory ? "dir" : "file"}</span>
      </button>
      {isDirectory && isExpanded && node.children?.length ? (
        <div className="grid gap-1">
          {node.children.map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              level={level + 1}
              expanded={expanded}
              selectedPath={selectedPath}
              onToggle={onToggle}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ProjectStructureViewer({ projectId, initialStructure }: ProjectStructureViewerProps) {
  const [structure] = useState<ProjectStructurePayload | null>(initialStructure);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(defaultExpandedPaths(initialStructure?.tree ?? [])));
  const [selectedPath, setSelectedPath] = useState(() => firstFilePath(initialStructure?.tree ?? []));
  const [filePayload, setFilePayload] = useState<ProjectFilePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("Select a file from the project tree to inspect its code or config.");
  const baseUrl = useMemo(() => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "", []);

  useEffect(() => {
    if (!selectedPath && structure?.tree?.length) {
      setSelectedPath(firstFilePath(structure.tree));
    }
  }, [selectedPath, structure]);

  useEffect(() => {
    if (!selectedPath) {
      setFilePayload(null);
      return;
    }
    let active = true;
    setLoading(true);
    setMessage(`Loading ${selectedPath} ...`);
    const params = new URLSearchParams({ path: selectedPath });
    fetch(`${baseUrl}/api/projects/${projectId}/file?${params.toString()}`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        const payload = (await response.json()) as ProjectFilePayload & { detail?: string };
        if (!response.ok) {
          throw new Error(payload.detail ?? "Unable to load file preview.");
        }
        return payload;
      })
      .then((payload) => {
        if (!active) {
          return;
        }
        setFilePayload(payload);
        setMessage(`Inspecting ${payload.relativePath}`);
      })
      .catch((error) => {
        if (!active) {
          return;
        }
        setFilePayload(null);
        setMessage(error instanceof Error ? error.message : "Unable to load file preview.");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [baseUrl, projectId, selectedPath]);

  if (!structure) {
    return <p className="text-sm text-[var(--muted)]">No structure payload is attached to this project yet.</p>;
  }

  const fileLines = (filePayload?.content || "Select a file from the tree to load its content.").split("\n");

  return (
    <div className="overflow-hidden rounded-[1.45rem] border border-[#253049] bg-[#141a26] shadow-[0_18px_44px_rgba(15,23,42,0.18)]">
      <div className="flex items-center justify-between gap-3 border-b border-white/8 bg-[#101622] px-4 py-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-white/40">Workspace editor</p>
          <p className="mt-1 text-sm font-semibold text-white">Project structure and code view</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <InfoPill tone="light">{structure.tree.length} top-level item(s)</InfoPill>
          {loading ? <InlineLoading label="Loading file" /> : <InfoPill tone="light">Read only</InfoPill>}
        </div>
      </div>

      <div className="grid min-h-[34rem] gap-0 xl:grid-cols-[320px_1fr]">
        <article className="border-b border-white/8 bg-[#182131] xl:border-b-0 xl:border-r">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 px-4 py-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.24em] text-white/35">Explorer</p>
              <p className="mt-1 text-xs text-white/55">{structure.root}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setExpanded(new Set(defaultExpandedPaths(structure.tree)))}
                className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100"
              >
                Expand
              </button>
              <button
                type="button"
                onClick={() => setExpanded(new Set())}
                className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100"
              >
                Collapse
              </button>
            </div>
          </div>
          <div className="max-h-[34rem] overflow-auto px-2 py-3">
            {structure.tree.map((node) => (
              <TreeNode
                key={node.path}
                node={node}
                level={0}
                expanded={expanded}
                selectedPath={selectedPath}
                onToggle={(path) =>
                  setExpanded((current) => {
                    const next = new Set(current);
                    if (next.has(path)) {
                      next.delete(path);
                    } else {
                      next.add(path);
                    }
                    return next;
                  })
                }
                onSelect={setSelectedPath}
              />
            ))}
          </div>
        </article>

        <article className="bg-[#161d2b]">
          <div className="border-b border-white/8 bg-[#101622] px-4 py-3">
            <div className="inline-flex max-w-full items-center gap-3 rounded-t-[0.8rem] border border-b-0 border-white/10 bg-[#161d2b] px-4 py-2">
              <span className="truncate font-['Courier_New',monospace] text-sm text-slate-100">
                {filePayload?.relativePath || selectedPath || "--"}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-400">{message}</p>
          </div>
          <div className="grid max-h-[34rem] overflow-auto bg-[#161d2b] md:grid-cols-[64px_1fr]">
            <div className="hidden border-r border-white/8 bg-[#182131] py-4 text-right font-['Courier_New',monospace] text-xs leading-6 text-slate-500 md:block">
              {fileLines.map((_, index) => (
                <div key={`line-${index + 1}`} className="px-3">
                  {index + 1}
                </div>
              ))}
            </div>
            <pre className="overflow-auto px-4 py-4 font-['Courier_New',monospace] text-xs leading-6 text-slate-100">
              {filePayload?.content || "Select a file from the tree to load its content."}
            </pre>
          </div>
        </article>
      </div>
    </div>
  );
}
