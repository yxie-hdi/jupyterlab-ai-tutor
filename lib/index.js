import { ICommandPalette, ToolbarButton } from '@jupyterlab/apputils';
import { INotebookTracker } from '@jupyterlab/notebook';
import { Widget } from '@lumino/widgets';
import { requestTutorResponse } from './api';
import { getNotebookTutorContext } from './context';
import { makePlaceholderResponse } from './responses';
class TutorPanel extends Widget {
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
    requires: [INotebookTracker, ICommandPalette],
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
            const context = getNotebookTutorContext(panel);
            const loading = `Detected ${context.assignmentTitle || 'the current notebook context'}${context.currentTaskLabel ? `, ${context.currentTaskLabel}` : ''}.\n\nRequesting the configured server-side LLM. If it is not configured, I will fall back to local placeholder guidance.`;
            tutorPanel.renderResponse(actionLabel, context, loading);
            app.shell.activateById(tutorPanel.id);
            requestTutorResponse(action, context).then(result => {
                var _a;
                if (result.ok && result.text) {
                    tutorPanel.renderResponse(actionLabel, context, result.text);
                    return;
                }
                const fallback = makePlaceholderResponse(action, context);
                console.warn('AI Tutor LLM unavailable; using local fallback.', (_a = result.error) !== null && _a !== void 0 ? _a : 'LLM not configured.');
                tutorPanel.renderResponse(actionLabel, context, `${fallback}\n\n[Local fallback: server-side LLM is unavailable or not configured for this model.]`);
            }).catch(reason => {
                const fallback = makePlaceholderResponse(action, context);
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
    const button = new ToolbarButton({
        label,
        tooltip,
        onClick
    });
    panel.toolbar.insertItem(10 + toolbarNames.length, name, button);
}
export default plugin;
