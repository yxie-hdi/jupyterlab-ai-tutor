import { ServerConnection } from '@jupyterlab/services';

import { NotebookTutorContext } from './context';
import { TutorAction } from './responses';

export interface TutorApiResult {
  ok: boolean;
  text?: string;
  model?: string;
  error?: string;
}

export async function requestTutorResponse(action: TutorAction, context: NotebookTutorContext): Promise<TutorApiResult> {
  const settings = ServerConnection.makeSettings();
  const url = new URL('jupyterlab-ai-tutor/chat', settings.baseUrl).toString();
  const response = await ServerConnection.makeRequest(url, {
    method: 'POST',
    body: JSON.stringify({ action, context })
  }, settings);
  return await response.json() as TutorApiResult;
}
