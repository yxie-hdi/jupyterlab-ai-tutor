import { ServerConnection } from '@jupyterlab/services';
export async function requestTutorResponse(action, context) {
    const settings = ServerConnection.makeSettings();
    const url = new URL('jupyterlab-ai-tutor/chat', settings.baseUrl).toString();
    const response = await ServerConnection.makeRequest(url, {
        method: 'POST',
        body: JSON.stringify({ action, context })
    }, settings);
    return await response.json();
}
