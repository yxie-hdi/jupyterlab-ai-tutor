"use strict";
(self["webpackChunkjupyterlab_ai_tutor"] = self["webpackChunkjupyterlab_ai_tutor"] || []).push([["lib_index_js"],{

/***/ "./lib/api.js"
/*!********************!*\
  !*** ./lib/api.js ***!
  \********************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   requestTutorResponse: () => (/* binding */ requestTutorResponse)
/* harmony export */ });
/* harmony import */ var _jupyterlab_services__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @jupyterlab/services */ "webpack/sharing/consume/default/@jupyterlab/services");
/* harmony import */ var _jupyterlab_services__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(_jupyterlab_services__WEBPACK_IMPORTED_MODULE_0__);

async function requestTutorResponse(action, context) {
    const settings = _jupyterlab_services__WEBPACK_IMPORTED_MODULE_0__.ServerConnection.makeSettings();
    const url = new URL('jupyterlab-ai-tutor/chat', settings.baseUrl).toString();
    const response = await _jupyterlab_services__WEBPACK_IMPORTED_MODULE_0__.ServerConnection.makeRequest(url, {
        method: 'POST',
        body: JSON.stringify({ action, context })
    }, settings);
    return await response.json();
}


/***/ },

/***/ "./lib/context.js"
/*!************************!*\
  !*** ./lib/context.js ***!
  \************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   getNotebookTutorContext: () => (/* binding */ getNotebookTutorContext)
/* harmony export */ });
function getNotebookTutorContext(panel) {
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


/***/ },

/***/ "./lib/index.js"
/*!**********************!*\
  !*** ./lib/index.js ***!
  \**********************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var _jupyterlab_apputils__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @jupyterlab/apputils */ "webpack/sharing/consume/default/@jupyterlab/apputils");
/* harmony import */ var _jupyterlab_apputils__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(_jupyterlab_apputils__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var _jupyterlab_notebook__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @jupyterlab/notebook */ "webpack/sharing/consume/default/@jupyterlab/notebook");
/* harmony import */ var _jupyterlab_notebook__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(_jupyterlab_notebook__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _lumino_widgets__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! @lumino/widgets */ "webpack/sharing/consume/default/@lumino/widgets");
/* harmony import */ var _lumino_widgets__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(_lumino_widgets__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _api__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./api */ "./lib/api.js");
/* harmony import */ var _context__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./context */ "./lib/context.js");
/* harmony import */ var _responses__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./responses */ "./lib/responses.js");






class TutorPanel extends _lumino_widgets__WEBPACK_IMPORTED_MODULE_2__.Widget {
    constructor(onAction) {
        super();
        this.onAction = onAction;
        this.id = 'jupyterlab-ai-tutor-panel';
        this.title.label = 'AI Tutor';
        this.title.caption = 'Classroom AI Tutor MVP';
        this.addClass('jp-AITutorPanel');
        this.renderEmpty();
    }
    renderResponse(actionLabel, context, response) {
        this.node.innerHTML = '';
        const title = document.createElement('h2');
        title.className = 'jp-AITutorPanel-title';
        title.textContent = actionLabel;
        const meta = document.createElement('div');
        meta.className = 'jp-AITutorPanel-meta';
        meta.textContent = `Selected cell: ${context.cellType}; ${context.outputSummary}`;
        const actions = this.renderActions();
        const responseNode = document.createElement('div');
        responseNode.className = 'jp-AITutorPanel-response';
        responseNode.textContent = response;
        const details = document.createElement('details');
        details.className = 'jp-AITutorPanel-context';
        const summary = document.createElement('summary');
        summary.textContent = 'Local context used';
        const contextText = document.createElement('pre');
        contextText.textContent = [
            'Detected context:',
            context.markdownContext || '(none found)',
            '',
            'Detection reason:',
            context.detectionReason || '(none)',
            '',
            'Selected cell source:',
            context.cellSource || '(empty)'
        ].join('\n');
        details.append(summary, contextText);
        this.node.append(title, meta, actions, responseNode, details);
    }
    renderEmpty() {
        this.node.innerHTML = '';
        const title = document.createElement('h2');
        title.className = 'jp-AITutorPanel-title';
        title.textContent = 'AI Tutor';
        const responseNode = document.createElement('div');
        responseNode.className = 'jp-AITutorPanel-response';
        responseNode.textContent = 'Open a notebook, select a cell, then use AI Hint, Check My Code, or Explain Output from the notebook toolbar.';
        this.node.append(title, this.renderActions(), responseNode);
    }
    renderActions() {
        const actions = document.createElement('div');
        actions.className = 'jp-AITutorPanel-actions';
        [
            ['hint', 'AI Hint'],
            ['check', 'Check My Code'],
            ['explain', 'Explain Output']
        ].forEach(([action, label]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.addEventListener('click', () => {
                this.onAction(action, label);
            });
            actions.appendChild(button);
        });
        return actions;
    }
}
const plugin = {
    id: 'jupyterlab-ai-tutor:plugin',
    description: 'Adds classroom AI tutoring placeholder buttons to notebook toolbars.',
    autoStart: true,
    requires: [_jupyterlab_notebook__WEBPACK_IMPORTED_MODULE_1__.INotebookTracker, _jupyterlab_apputils__WEBPACK_IMPORTED_MODULE_0__.ICommandPalette],
    activate: (app, notebooks, palette) => {
        const tutorPanel = new TutorPanel((action, actionLabel) => {
            const panel = notebooks.currentWidget;
            if (!panel) {
                tutorPanel.renderResponse(actionLabel, {
                    cellIndex: -1,
                    cellType: 'none',
                    cellSource: '',
                    assignmentTitle: '',
                    assignmentType: 'unknown',
                    assignmentMarkdown: '',
                    currentTaskLabel: '',
                    currentTaskText: '',
                    detectionReason: 'No active notebook is selected.',
                    markdownContext: '',
                    outputSummary: 'No active notebook is selected.'
                }, 'Open or select a notebook first, then try this action again.');
                app.shell.activateById(tutorPanel.id);
                return;
            }
            runAction(panel, action, actionLabel);
        });
        app.shell.add(tutorPanel, 'right', { rank: 700 });
        function runAction(panel, action, actionLabel) {
            const context = (0,_context__WEBPACK_IMPORTED_MODULE_4__.getNotebookTutorContext)(panel);
            const loading = `Detected ${context.assignmentTitle || 'the current notebook context'}${context.currentTaskLabel ? `, ${context.currentTaskLabel}` : ''}.\n\nRequesting the configured server-side LLM. If it is not configured, I will fall back to local placeholder guidance.`;
            tutorPanel.renderResponse(actionLabel, context, loading);
            app.shell.activateById(tutorPanel.id);
            (0,_api__WEBPACK_IMPORTED_MODULE_3__.requestTutorResponse)(action, context).then(result => {
                var _a;
                if (result.ok && result.text) {
                    tutorPanel.renderResponse(actionLabel, context, result.text);
                    return;
                }
                const fallback = (0,_responses__WEBPACK_IMPORTED_MODULE_5__.makePlaceholderResponse)(action, context);
                console.warn('AI Tutor LLM unavailable; using local fallback.', (_a = result.error) !== null && _a !== void 0 ? _a : 'LLM not configured.');
                tutorPanel.renderResponse(actionLabel, context, `${fallback}\n\n[Local fallback: server-side LLM is unavailable or not configured for this model.]`);
            }).catch(reason => {
                const fallback = (0,_responses__WEBPACK_IMPORTED_MODULE_5__.makePlaceholderResponse)(action, context);
                console.warn('AI Tutor request failed; using local fallback.', reason);
                tutorPanel.renderResponse(actionLabel, context, `${fallback}\n\n[Local fallback: server-side LLM request failed.]`);
            });
        }
        const setupNotebook = (panel) => {
            panel.context.ready.then(() => {
                addToolbarButton(panel, 'aiHint', 'AI Hint', 'Get a scaffolded local hint for the selected cell.', () => {
                    runAction(panel, 'hint', 'AI Hint');
                });
                addToolbarButton(panel, 'checkMyCode', 'Check My Code', 'Check the selected code cell with local placeholder rules.', () => {
                    runAction(panel, 'check', 'Check My Code');
                });
                addToolbarButton(panel, 'explainOutput', 'Explain Output', 'Explain the selected cell output with a local placeholder response.', () => {
                    runAction(panel, 'explain', 'Explain Output');
                });
            }).catch(reason => {
                console.warn('AI Tutor toolbar setup skipped because notebook context was not ready.', reason);
            });
        };
        notebooks.widgetAdded.connect((_, panel) => {
            setupNotebook(panel);
        });
        notebooks.currentChanged.connect((_, panel) => {
            if (panel) {
                setupNotebook(panel);
            }
        });
        notebooks.forEach(panel => {
            setupNotebook(panel);
        });
        app.restored.then(() => {
            notebooks.forEach(panel => {
                setupNotebook(panel);
            });
            if (notebooks.currentWidget) {
                setupNotebook(notebooks.currentWidget);
            }
        }).catch(reason => {
            console.warn('AI Tutor restored notebook setup skipped.', reason);
        });
        app.commands.addCommand('jupyterlab-ai-tutor:open-panel', {
            label: 'Open AI Tutor Panel',
            execute: () => {
                app.shell.activateById(tutorPanel.id);
            }
        });
        palette.addItem({
            command: 'jupyterlab-ai-tutor:open-panel',
            category: 'AI Tutor'
        });
    }
};
function addToolbarButton(panel, name, label, tooltip, onClick) {
    const toolbarNames = Array.from(panel.toolbar.names());
    if (toolbarNames.includes(name)) {
        return;
    }
    const button = new _jupyterlab_apputils__WEBPACK_IMPORTED_MODULE_0__.ToolbarButton({
        label,
        tooltip,
        onClick
    });
    panel.toolbar.insertItem(10 + toolbarNames.length, name, button);
}
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (plugin);


/***/ },

/***/ "./lib/responses.js"
/*!**************************!*\
  !*** ./lib/responses.js ***!
  \**************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   makePlaceholderResponse: () => (/* binding */ makePlaceholderResponse)
/* harmony export */ });
function makePlaceholderResponse(action, context) {
    if (context.cellType === 'none') {
        return 'Select a notebook cell first. I will use that cell and nearby exercise text to produce local placeholder guidance.';
    }
    if (action === 'hint') {
        return makeHint(context);
    }
    if (action === 'check') {
        return checkCode(context);
    }
    return explainOutput(context);
}
function makeHint(context) {
    const combined = `${context.markdownContext}\n${context.currentTaskText}\n${context.cellSource}`.toLowerCase();
    if (combined.includes('histogram') || combined.includes('hist')) {
        return 'Think about which dataframe column stores the values you want to visualize. For a histogram, focus on one numeric column, choose a reasonable bin count, and add labels so the reader knows what the distribution represents.';
    }
    if (combined.includes('scatter')) {
        return 'A scatter plot needs two numeric variables: one for the x-axis and one for the y-axis. Before plotting, decide what relationship you are trying to inspect, then label both axes clearly.';
    }
    if (combined.includes('heatmap') || combined.includes('correlation')) {
        return 'Start by identifying the numeric columns and computing their correlations. The visualization should help you compare relationship strength, so pay attention to the color scale and the meaning of positive values.';
    }
    if (combined.includes('boxplot') || combined.includes('violin')) {
        return 'Think about the grouping variable and the numeric measurement. The plot should make comparison easier, so check whether the x-axis is categorical and the y-axis is numeric.';
    }
    if (context.currentTaskText) {
        return `For ${context.currentTaskLabel}, focus on this requirement: ${context.currentTaskText} Identify the data column(s), then write only the next plotting or pandas step.`;
    }
    return 'Break the task into one small next step: identify the input data, choose the appropriate pandas or plotting function, and decide what the output should show. Try writing only that next step first.';
}
function checkCode(context) {
    const source = context.cellSource;
    if (context.cellType !== 'code') {
        return 'This is not a code cell. For code checking, select the code cell you want to inspect.';
    }
    if (!source.trim()) {
        if (context.currentTaskText) {
            return `This code cell is empty. Detected ${context.currentTaskLabel}: ${context.currentTaskText}\n\nStart by writing one small attempt for this task. I cannot check mistakes until there is code to inspect.`;
        }
        return 'This code cell is empty. Add one small attempt first, then use Check My Code to inspect likely mistakes.';
    }
    if (/df\[['"]weight['"]\]/.test(source)) {
        return "Check the exact column name. Python and pandas column names are case-sensitive, and this notebook uses `Weight` with a capital W.";
    }
    if (/df\[['"]height['"]\]/.test(source)) {
        return "Check the exact column name. Python and pandas column names are case-sensitive, and this notebook uses `Height` with a capital H.";
    }
    if (/read_csv/.test(source) && !/weight-height\.csv/.test(source)) {
        return 'The notebook expects the Moodle file `weight-height.csv` to be in the same folder as the notebook. Check the filename and path carefully.';
    }
    if (/sns\./.test(source) && !/import\s+seaborn\s+as\s+sns/.test(source)) {
        return 'This cell uses `sns`. Make sure an earlier cell imported seaborn as `sns`, and run the import cell before this one.';
    }
    if (/plt\./.test(source) && !/import\s+matplotlib\.pyplot\s+as\s+plt/.test(source)) {
        return 'This cell uses `plt`. Make sure an earlier cell imported matplotlib.pyplot as `plt`, and run the import cell before this one.';
    }
    return 'No obvious placeholder-rule issue was found. Next, run the cell and read any error message carefully: the line number, variable name, and column spelling are usually the most useful clues.';
}
function explainOutput(context) {
    const combined = `${context.markdownContext}\n${context.currentTaskText}\n${context.cellSource}`.toLowerCase();
    if (context.cellType === 'code' && !context.cellSource.trim()) {
        if (context.currentTaskText) {
            return `This is an empty code cell for ${context.currentTaskLabel}: ${context.currentTaskText}\n\nThere is no output to explain yet. First write and run a small attempt for this task; then I can explain the result or chart.`;
        }
        return 'This code cell is empty, so there is no output to explain yet. Write and run a small attempt first.';
    }
    if (context.outputSummary.includes('no saved output')) {
        return 'This cell does not have output yet. Run it first, then use Explain Output again to connect the result back to the exercise goal.';
    }
    if (combined.includes('corr') || combined.includes('heatmap')) {
        return 'A correlation heatmap summarizes how strongly numeric variables move together. A high positive value means the two variables tend to increase together; in this dataset, think about how Height and Weight relate.';
    }
    if (combined.includes('hist')) {
        return 'A histogram shows the distribution of one numeric variable. Look for the center, spread, skew, and whether there are unusually high or low values.';
    }
    if (combined.includes('scatter')) {
        return 'A scatter plot shows the relationship between two numeric variables. Look for an upward or downward pattern, clusters, and points that do not follow the main trend.';
    }
    if (combined.includes('boxplot')) {
        return 'A boxplot summarizes median, spread, and possible outliers. Compare the boxes and median lines to reason about differences between groups.';
    }
    return `The selected cell output summary is: ${context.outputSummary} Use the exercise prompt to ask what the output proves, what pattern is visible, and whether the result matches your expectation.`;
}


/***/ }

}]);
//# sourceMappingURL=lib_index_js.382eff47c2e859621604.js.map