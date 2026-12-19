import type { JSONContent } from '@tiptap/core';
import type {
  AllowedMarkType,
  ReportBlockNode,
  ReportBulletListNode,
  ReportDocument,
  ReportInlineNode,
  ReportListItemNode,
  ReportMark,
  ReportOrderedListNode,
  ReportParagraphNode,
} from '@/lib/types';

const ALLOWED_MARKS = new Set<AllowedMarkType>(['bold', 'italic', 'underline']);

function normalizeMarks(rawMarks: JSONContent['marks']): ReportMark[] | undefined {
  if (!Array.isArray(rawMarks) || rawMarks.length === 0) return undefined;
  const seen = new Set<AllowedMarkType>();
  const clean: ReportMark[] = [];
  for (const mark of rawMarks) {
    const type = mark?.type as AllowedMarkType | undefined;
    if (type && ALLOWED_MARKS.has(type) && !seen.has(type)) {
      seen.add(type);
      clean.push({ type });
    }
  }
  return clean.length > 0 ? clean : undefined;
}

function normalizeInlineNodes(
  rawNodes: JSONContent[] | undefined,
): ReportInlineNode[] | undefined {
  if (!Array.isArray(rawNodes) || rawNodes.length === 0) return undefined;
  const result: ReportInlineNode[] = [];

  for (const node of rawNodes) {
    if (node.type === 'text' && typeof node.text === 'string' && node.text.length > 0) {
      const marks = normalizeMarks(node.marks);
      result.push(marks ? { type: 'text', text: node.text, marks } : { type: 'text', text: node.text });
    } else if (node.type === 'hardBreak') {
      result.push({ type: 'hardBreak' });
    }
  }

  return result.length > 0 ? result : undefined;
}

function normalizeParagraph(raw: JSONContent): ReportParagraphNode {
  const content = normalizeInlineNodes(raw.content);
  return content ? { type: 'paragraph', content } : { type: 'paragraph' };
}

function normalizeKeyImage(raw: JSONContent): ReportBlockNode | null {
  const imageId =
    typeof raw.attrs?.imageId === 'string' ? raw.attrs.imageId : '';
  const caption =
    typeof raw.attrs?.caption === 'string' ? raw.attrs.caption.slice(0, 300) : '';
  if (!imageId) return null;
  return {
    type: 'keyImage',
    attrs: { imageId, caption },
  };
}

function normalizeList(
  raw: JSONContent,
  depth: number,
  hoistedImages: ReportBlockNode[],
): ReportBulletListNode | ReportOrderedListNode | null {
  if (!Array.isArray(raw.content)) return null;
  const items: ReportListItemNode[] = [];

  for (const child of raw.content) {
    if (child.type !== 'listItem' || !Array.isArray(child.content)) continue;
    const itemBlocks: ReportListItemNode['content'] = [];
    for (const block of child.content) {
      if (block.type === 'paragraph') {
        itemBlocks.push(normalizeParagraph(block));
      } else if (block.type === 'keyImage') {
        // Defense-in-depth: never drop a keyImage if it ever appears inside a list
        const hoisted = normalizeKeyImage(block);
        if (hoisted) hoistedImages.push(hoisted);
      } else if (
        depth < 1 &&
        (block.type === 'bulletList' || block.type === 'orderedList')
      ) {
        const nested = normalizeList(block, depth + 1, hoistedImages);
        if (nested) itemBlocks.push(nested);
      }
    }
    if (itemBlocks.length === 0) {
      itemBlocks.push({ type: 'paragraph' });
    }
    items.push({ type: 'listItem', content: itemBlocks });
  }

  if (items.length === 0) return null;

  if (raw.type === 'orderedList') {
    const start =
      typeof raw.attrs?.start === 'number' &&
      Number.isInteger(raw.attrs.start) &&
      raw.attrs.start >= 1
        ? raw.attrs.start
        : undefined;
    return start && start !== 1
      ? { type: 'orderedList', attrs: { start }, content: items }
      : { type: 'orderedList', content: items };
  }

  return { type: 'bulletList', content: items };
}

export function normalizeTipTapDocument(raw: JSONContent): ReportDocument {
  const blocks: ReportBlockNode[] = [];

  if (Array.isArray(raw.content)) {
    for (const node of raw.content) {
      if (node.type === 'paragraph') {
        blocks.push(normalizeParagraph(node));
      } else if (node.type === 'heading') {
        const level = node.attrs?.level === 3 ? 3 : 2;
        const content = normalizeInlineNodes(node.content);
        blocks.push(
          content
            ? { type: 'heading', attrs: { level }, content }
            : { type: 'heading', attrs: { level } },
        );
      } else if (node.type === 'bulletList' || node.type === 'orderedList') {
        const hoistedImages: ReportBlockNode[] = [];
        const list = normalizeList(node, 0, hoistedImages);
        if (list) blocks.push(list);
        for (const hoisted of hoistedImages) {
          blocks.push(hoisted);
        }
      } else if (node.type === 'keyImage') {
        const normalized = normalizeKeyImage(node);
        if (normalized) blocks.push(normalized);
      }
    }
  }

  if (blocks.length === 0) {
    blocks.push({ type: 'paragraph' });
  }

  return {
    type: 'doc',
    content: blocks,
  };
}

export interface InitialCursorDocLike {
  childCount: number;
  child(index: number): {
    type: { name: string };
    textContent: string;
    content: { size: number };
    nodeSize: number;
  };
}

/**
 * Returns the initial ProseMirror cursor position when opening an editable report:
 * inside the empty paragraph right after a "Findings" heading for template studies,
 * or 'end' for populated drafts so radiologists can resume typing immediately.
 */
export function findInitialCursorPos(doc: InitialCursorDocLike): number | 'end' {
  let offset = 0;
  let seenFindingsHeading = false;

  for (let i = 0; i < doc.childCount; i += 1) {
    const child = doc.child(i);
    if (seenFindingsHeading) {
      if (child.type.name === 'paragraph' && child.content.size === 0) {
        return offset + 1;
      }
      seenFindingsHeading = false;
    }
    if (
      child.type.name === 'heading' &&
      /^findings$/i.test(child.textContent.trim())
    ) {
      seenFindingsHeading = true;
    }
    offset += child.nodeSize;
  }

  return 'end';
}
