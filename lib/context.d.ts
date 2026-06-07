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
export declare function getNotebookTutorContext(panel: NotebookPanel): NotebookTutorContext;
