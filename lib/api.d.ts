import { NotebookTutorContext } from './context';
import { TutorAction } from './responses';
export interface TutorApiResult {
    ok: boolean;
    text?: string;
    model?: string;
    error?: string;
}
export declare function requestTutorResponse(action: TutorAction, context: NotebookTutorContext): Promise<TutorApiResult>;
