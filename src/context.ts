import { Cell } from '@jupyterlab/cells';
import { NotebookPanel } from '@jupyterlab/notebook';

export interface NotebookTutorContext {
  cellIndex: number;
  cellType: string;
  cellSource: string;
  outputSummary: string;
  assignmentTitle: string;
  assignmentType: 'exercise' | 'challenge' | 'section' | 'unknown';
  assignmentMarkdown: string;
  currentTaskLabel: string;
  currentTaskText: string;
  detectionReason: string;
  markdownContext: string;
}

interface TaskSpec {
  kind: 'Task' | 'Question' | 'Challenge';
  label: string;
  text: string;
}

interface AssignmentBlock {
  markdownIndex: number;
  endIndex: number;
  type: 'exercise' | 'challenge';
  number: string;
  title: string;
  markdown: string;
  tasks: TaskSpec[];
  codeCellIndexes: number[];
}

export function getNotebookTutorContext(panel: NotebookPanel): NotebookTutorContext {
  const notebook = panel.content;
  const activeCell = notebook.activeCell;

  if (!activeCell) {
    return emptyContext('No active cell is selected.');
  }

  const widgets = notebook.widgets;
  const activeIndex = widgets.indexOf(activeCell);
  const cellSource = getCellSource(activeCell);
  const blocks = buildAssignmentBlocks(widgets);
  const block = findAssignmentBlock(blocks, activeIndex);
  const task = block ? findCurrentTask(block, activeIndex, cellSource) : null;
  const fallbackMarkdown = findNearbyMarkdown(widgets, activeIndex);

  const assignmentTitle = block?.title ?? findNearestSectionTitle(widgets, activeIndex);
  const assignmentMarkdown = block?.markdown ?? fallbackMarkdown;
  const taskText = task?.text ?? '';

  return {
    cellIndex: activeIndex,
    cellType: activeCell.model.type,
    cellSource,
    outputSummary: summarizeOutputs(activeCell),
    assignmentTitle,
    assignmentType: block?.type ?? (assignmentTitle ? 'section' : 'unknown'),
    assignmentMarkdown,
    currentTaskLabel: task ? `${task.kind} ${task.label}` : '',
    currentTaskText: taskText,
    detectionReason: block
      ? makeDetectionReason(block, activeIndex, task)
      : 'No Exercise/Challenge block was detected; using nearby markdown fallback.',
    markdownContext: formatStructuredMarkdownContext(assignmentTitle, assignmentMarkdown, task, fallbackMarkdown)
  };
}

function emptyContext(outputSummary: string): NotebookTutorContext {
  return {
    cellIndex: -1,
    cellType: 'none',
    cellSource: '',
    outputSummary,
    assignmentTitle: '',
    assignmentType: 'unknown',
    assignmentMarkdown: '',
    currentTaskLabel: '',
    currentTaskText: '',
    detectionReason: outputSummary,
    markdownContext: ''
  };
}

function buildAssignmentBlocks(widgets: readonly Cell[]): AssignmentBlock[] {
  const starts: AssignmentBlock[] = [];

  widgets.forEach((cell, index) => {
    if (cell.model.type !== 'markdown') {
      return;
    }

    const source = getCellSource(cell);
    const match = source.match(/^\s*#{1,6}\s+(Exercise|Challenge)\s+(\d+)\s*:?\s*(.*)$/im);
    if (!match) {
      return;
    }

    const type = match[1].toLowerCase() as 'exercise' | 'challenge';
    const number = match[2];
    const title = cleanMarkdownHeading(match[0]);
    starts.push({
      markdownIndex: index,
      endIndex: widgets.length,
      type,
      number,
      title,
      markdown: source.trim(),
      tasks: extractTasks(source, type, number, title),
      codeCellIndexes: []
    });
  });

  starts.forEach((block, blockIndex) => {
    const next = starts[blockIndex + 1];
    block.endIndex = next ? next.markdownIndex : findBlockEnd(widgets, block.markdownIndex);
    block.codeCellIndexes = collectCodeCells(widgets, block.markdownIndex + 1, block.endIndex);
  });

  return starts;
}

function findBlockEnd(widgets: readonly Cell[], startIndex: number): number {
  for (let i = startIndex + 1; i < widgets.length; i += 1) {
    const cell = widgets[i];
    if (cell.model.type !== 'markdown') {
      continue;
    }

    const source = getCellSource(cell).trim();
    if (/^\s*#{1,4}\s+/.test(source)) {
      return i;
    }
  }

  return widgets.length;
}

function collectCodeCells(widgets: readonly Cell[], start: number, end: number): number[] {
  const indexes: number[] = [];
  for (let i = start; i < end; i += 1) {
    if (widgets[i].model.type === 'code') {
      indexes.push(i);
    }
  }
  return indexes;
}

function extractTasks(markdown: string, type: 'exercise' | 'challenge', number: string, title: string): TaskSpec[] {
  const tasks = [...markdown.matchAll(/\*\*(Task|Question)\s+([A-Z])\*\*\s*:?\s*([^\n]+)/g)].map(match => ({
    kind: match[1] as 'Task' | 'Question',
    label: match[2],
    text: match[3].trim()
  }));

  if (tasks.length || type === 'exercise') {
    return tasks;
  }

  return [{
    kind: 'Challenge',
    label: number,
    text: title
  }];
}

function findAssignmentBlock(blocks: AssignmentBlock[], activeIndex: number): AssignmentBlock | null {
  return blocks.find(block => activeIndex >= block.markdownIndex && activeIndex < block.endIndex) ?? null;
}

function findCurrentTask(block: AssignmentBlock, activeIndex: number, cellSource: string): TaskSpec | null {
  const explicit = findExplicitTaskLabel(cellSource);
  if (explicit) {
    const task = block.tasks.find(candidate => candidate.label === explicit.label && candidate.kind === explicit.kind)
      ?? block.tasks.find(candidate => candidate.label === explicit.label)
      ?? null;
    if (task) {
      return task;
    }
  }

  if (block.type === 'challenge') {
    return block.tasks[0] ?? null;
  }

  const codePosition = block.codeCellIndexes.indexOf(activeIndex);
  if (codePosition >= 0 && codePosition < block.tasks.length) {
    return block.tasks[codePosition];
  }

  if (block.tasks.length === 1) {
    return block.tasks[0];
  }

  return null;
}

function findExplicitTaskLabel(source: string): { kind: 'Task' | 'Question'; label: string } | null {
  const match = source.match(/^\s*#\s*(Task|Question)\s+([A-Z])\b/im);
  if (!match) {
    return null;
  }
  return {
    kind: match[1] as 'Task' | 'Question',
    label: match[2]
  };
}

function makeDetectionReason(block: AssignmentBlock, activeIndex: number, task: TaskSpec | null): string {
  if (activeIndex === block.markdownIndex) {
    return `Selected the ${block.type} markdown cell directly.`;
  }

  if (task) {
    return `${block.title}; mapped selected cell ${activeIndex} to ${task.kind} ${task.label}.`;
  }

  return `${block.title}; selected cell ${activeIndex} is inside the block, but no specific task was mapped.`;
}

function formatStructuredMarkdownContext(
  assignmentTitle: string,
  assignmentMarkdown: string,
  task: TaskSpec | null,
  fallbackMarkdown: string
): string {
  const parts = [
    'Detected assignment:',
    assignmentTitle || '(none)',
    '',
    'Detected task:',
    task ? `${task.kind} ${task.label}: ${task.text}` : '(whole assignment or unmapped task)',
    '',
    'Assignment markdown:',
    assignmentMarkdown || '(none)'
  ];

  if (fallbackMarkdown && fallbackMarkdown !== assignmentMarkdown) {
    parts.push('', 'Nearby markdown fallback:', fallbackMarkdown);
  }

  return parts.join('\n');
}

function findNearestSectionTitle(widgets: readonly Cell[], activeIndex: number): string {
  for (let i = activeIndex; i >= 0; i -= 1) {
    const cell = widgets[i];
    if (cell.model.type !== 'markdown') {
      continue;
    }

    const source = getCellSource(cell);
    const heading = source.split(/\r?\n/).find(line => /^\s*#{1,6}\s+/.test(line));
    if (heading) {
      return cleanMarkdownHeading(heading);
    }
  }

  return '';
}

function cleanMarkdownHeading(heading: string): string {
  return heading.replace(/^\s*#{1,6}\s*/, '').trim();
}

function findNearbyMarkdown(widgets: readonly Cell[], activeIndex: number): string {
  if (activeIndex < 0) {
    return '';
  }

  const nearby: string[] = [];

  for (let i = activeIndex - 1; i >= 0 && nearby.length < 2; i -= 1) {
    const cell = widgets[i];
    if (cell.model.type === 'markdown') {
      const source = getCellSource(cell).trim();
      if (source) {
        nearby.unshift(source);
      }
    }
  }

  for (let i = activeIndex + 1; i < widgets.length && nearby.length < 3; i += 1) {
    const cell = widgets[i];
    if (cell.model.type === 'markdown') {
      const source = getCellSource(cell).trim();
      if (source) {
        nearby.push(source);
      }
      break;
    }
  }

  return nearby.join('\n\n---\n\n');
}

function getCellSource(cell: Cell): string {
  return cell.model.sharedModel.getSource();
}

function summarizeOutputs(cell: Cell): string {
  if (cell.model.type !== 'code') {
    return 'The selected cell is not a code cell.';
  }

  const codeModel = cell.model as {
    outputs?: {
      length: number;
      toJSON: () => Array<{
        output_type?: string;
        name?: string;
        text?: string | string[];
        ename?: string;
        evalue?: string;
        traceback?: string[];
        data?: Record<string, unknown>;
      }>;
    };
  };
  const outputModel = codeModel.outputs;

  if (!outputModel || !outputModel.length) {
    return 'This code cell has no saved output yet.';
  }

  const outputs = outputModel.toJSON();
  const kinds = outputs.map(output => output.output_type).join(', ');
  const hasImage = outputs.some(output => Boolean(output.data && 'image/png' in output.data));
  const snippets = outputs
    .map(output => summarizeOutputItem(output))
    .filter(Boolean);

  return [
    `${outputModel.length} output item(s): ${kinds}${hasImage ? '; includes a chart/image output.' : '.'}`,
    ...snippets
  ].join('\n');
}

function summarizeOutputItem(output: {
  output_type?: string;
  name?: string;
  text?: string | string[];
  ename?: string;
  evalue?: string;
  traceback?: string[];
  data?: Record<string, unknown>;
}): string {
  if (output.output_type === 'stream' && output.text) {
    return `Stream output: ${clipText(asText(output.text), 800)}`;
  }

  if (output.output_type === 'error') {
    const traceback = output.traceback?.join('\n') ?? '';
    return `Error output: ${output.ename ?? 'Error'} ${output.evalue ?? ''}\n${clipText(traceback, 1000)}`.trim();
  }

  const plain = output.data?.['text/plain'];
  if (plain) {
    return `Text output: ${clipText(asText(plain), 1000)}`;
  }

  return '';
}

function asText(value: unknown): string {
  if (Array.isArray(value)) {
    return value.join('');
  }
  return String(value);
}

function clipText(text: string, maxLength: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }
  return `${trimmed.slice(0, maxLength)}...`;
}
