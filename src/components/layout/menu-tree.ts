import type { MenuProps } from "antd";
import type React from "react";

/**
 * Small helpers over an Ant Design menu tree. The menu now nests two ways: a "group" (a heading
 * such as O&M, never collapses) and a submenu (a vendor such as SolisCloud, opens and closes).
 * Leaf keys are route paths.
 */

type Node = {
  key?: React.Key;
  type?: string;
  label?: React.ReactNode;
  children?: Node[];
};

const nodes = (items: MenuProps["items"]): Node[] => (items ?? []).filter(Boolean) as Node[];

/** A leaf matches the path exactly, or as a prefix so /soliscloud/stations/7 finds Stations. */
function matchLength(key: React.Key | undefined, pathname: string): number {
  if (typeof key !== "string" || !key.startsWith("/")) return -1;
  return pathname === key || pathname.startsWith(key + "/") ? key.length : -1;
}

interface Match {
  key: string;
  label: React.ReactNode;
  /** Group heading or submenu title the page sits under, nearest first. */
  trail: React.ReactNode[];
  /** Keys of the submenus that must be open to show it. */
  openKeys: string[];
}

/** The leaf that best matches the current path, with where it sits in the menu. */
export function findMenuMatch(items: MenuProps["items"], pathname: string): Match | null {
  let best: Match | null = null;
  let bestLength = -1;

  const walk = (list: Node[], trail: React.ReactNode[], openKeys: string[]) => {
    for (const node of list) {
      if (node.children) {
        const isGroup = node.type === "group";
        walk(
          nodes(node.children as MenuProps["items"]),
          [node.label, ...trail],
          isGroup || typeof node.key !== "string" ? openKeys : [...openKeys, node.key],
        );
        continue;
      }
      const length = matchLength(node.key, pathname);
      if (length > bestLength) {
        bestLength = length;
        best = { key: node.key as string, label: node.label, trail, openKeys };
      }
    }
  };
  walk(nodes(items), [], []);
  return best;
}

/** The same tree without the leaves whose keys are hidden, and without groups left empty. */
export function withoutKeys(items: MenuProps["items"], hidden: Set<string>): MenuProps["items"] {
  const prune = (list: Node[]): Node[] =>
    list.flatMap((node) => {
      if (node.children) {
        const children = prune(nodes(node.children as MenuProps["items"]));
        return children.length ? [{ ...node, children }] : [];
      }
      return typeof node.key === "string" && hidden.has(node.key) ? [] : [node];
    });
  return prune(nodes(items)) as MenuProps["items"];
}
