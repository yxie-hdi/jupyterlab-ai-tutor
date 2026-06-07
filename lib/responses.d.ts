import { NotebookTutorContext } from './context';
export type TutorAction = 'hint' | 'check' | 'explain';
export declare function makePlaceholderResponse(action: TutorAction, context: NotebookTutorContext): string;
