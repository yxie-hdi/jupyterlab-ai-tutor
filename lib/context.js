export function getNotebookTutorContext(panel) {
    var _a, _b, _c, _d;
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
    const assignmentTitle = (_a = block === null || block === void 0 ? void 0 : block.title) !== null && _a !== void 0 ? _a : findNearestSectionTitle(widgets, activeIndex);
    const assignmentMarkdown = (_b = block === null || block === void 0 ? void 0 : block.markdown) !== null && _b !== void 0 ? _b : fallbackMarkdown;
    const taskText = (_c = task === null || task === void 0 ? void 0 : task.text) !== null && _c !== void 0 ? _c : '';
    return {
        cellIndex: activeIndex,
        cellType: activeCell.model.type,
        cellSource,
        outputSummary: summarizeOutputs(activeCell),
        assignmentTitle,
        assignmentType: (_d = block === null || block === void 0 ? void 0 : block.type) !== null && _d !== void 0 ? _d : (assignmentTitle ? 'section' : 'unknown'),
        assignmentMarkdown,
        currentTaskLabel: task ? `${task.kind} ${task.label}` : '',
        currentTaskText: taskText,
        detectionReason: block
            ? makeDetectionReason(block, activeIndex, task)
            : 'No Exercise/Challenge block was detected; using nearby markdown fallback.',
        markdownContext: formatStructuredMarkdownContext(assignmentTitle, assignmentMarkdown, task, fallbackMarkdown)
    };
}
function emptyContext(outputSummary) {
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
function buildAssignmentBlocks(widgets) {
    const starts = [];
    widgets.forEach((cell, index) => {
        if (cell.model.type !== 'markdown') {
            return;
        }
        const source = getCellSource(cell);
        const match = source.match(/^\s*#{1,6}\s+(Exercise|Challenge)\s+(\d+)\s*:?\s*(.*)$/im);
        if (!match) {
            return;
        }
        const type = match[1].toLowerCase();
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
function findBlockEnd(widgets, startIndex) {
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
function collectCodeCells(widgets, start, end) {
    const indexes = [];
    for (let i = start; i < end; i += 1) {
        if (widgets[i].model.type === 'code') {
            indexes.push(i);
        }
    }
    return indexes;
}
function extractTasks(markdown, type, number, title) {
    const tasks = [...markdown.matchAll(/\*\*(Task|Question)\s+([A-Z])\*\*\s*:?\s*([^\n]+)/g)].map(match => ({
        kind: match[1],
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
function findAssignmentBlock(blocks, activeIndex) {
    var _a;
    return (_a = blocks.find(block => activeIndex >= block.markdownIndex && activeIndex < block.endIndex)) !== null && _a !== void 0 ? _a : null;
}
function findCurrentTask(block, activeIndex, cellSource) {
    var _a, _b, _c;
    const explicit = findExplicitTaskLabel(cellSource);
    if (explicit) {
        const task = (_b = (_a = block.tasks.find(candidate => candidate.label === explicit.label && candidate.kind === explicit.kind)) !== null && _a !== void 0 ? _a : block.tasks.find(candidate => candidate.label === explicit.label)) !== null && _b !== void 0 ? _b : null;
        if (task) {
            return task;
        }
    }
    if (block.type === 'challenge') {
        return (_c = block.tasks[0]) !== null && _c !== void 0 ? _c : null;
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
function findExplicitTaskLabel(source) {
    const match = source.match(/^\s*#\s*(Task|Question)\s+([A-Z])\b/im);
    if (!match) {
        return null;
    }
    return {
        kind: match[1],
        label: match[2]
    };
}
function makeDetectionReason(block, activeIndex, task) {
    if (activeIndex === block.markdownIndex) {
        return `Selected the ${block.type} markdown cell directly.`;
    }
    if (task) {
        return `${block.title}; mapped selected cell ${activeIndex} to ${task.kind} ${task.label}.`;
    }
    return `${block.title}; selected cell ${activeIndex} is inside the block, but no specific task was mapped.`;
}
function formatStructuredMarkdownContext(assignmentTitle, assignmentMarkdown, task, fallbackMarkdown) {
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
function findNearestSectionTitle(widgets, activeIndex) {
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
function cleanMarkdownHeading(heading) {
    return heading.replace(/^\s*#{1,6}\s*/, '').trim();
}
function findNearbyMarkdown(widgets, activeIndex) {
    if (activeIndex < 0) {
        return '';
    }
    const nearby = [];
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
function getCellSource(cell) {
    return cell.model.sharedModel.getSource();
}
function summarizeOutputs(cell) {
    if (cell.model.type !== 'code') {
        return 'The selected cell is not a code cell.';
    }
    const codeModel = cell.model;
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
function summarizeOutputItem(output) {
    var _a, _b, _c, _d, _e;
    if (output.output_type === 'stream' && output.text) {
        return `Stream output: ${clipText(asText(output.text), 800)}`;
    }
    if (output.output_type === 'error') {
        const traceback = (_b = (_a = output.traceback) === null || _a === void 0 ? void 0 : _a.join('\n')) !== null && _b !== void 0 ? _b : '';
        return `Error output: ${(_c = output.ename) !== null && _c !== void 0 ? _c : 'Error'} ${(_d = output.evalue) !== null && _d !== void 0 ? _d : ''}\n${clipText(traceback, 1000)}`.trim();
    }
    const plain = (_e = output.data) === null || _e === void 0 ? void 0 : _e['text/plain'];
    if (plain) {
        return `Text output: ${clipText(asText(plain), 1000)}`;
    }
    return '';
}
function asText(value) {
    if (Array.isArray(value)) {
        return value.join('');
    }
    return String(value);
}
function clipText(text, maxLength) {
    const trimmed = text.trim();
    if (trimmed.length <= maxLength) {
        return trimmed;
    }
    return `${trimmed.slice(0, maxLength)}...`;
}
