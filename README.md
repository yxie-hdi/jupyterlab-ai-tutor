# JupyterLab AI Tutor

A JupyterLab extension for classroom notebooks. It adds notebook-aware AI help
buttons so students can ask for hints, code checks, and output explanations
while working inside a JupyterLab notebook.

Repository: https://github.com/yxie-hdi/jupyterlab-ai-tutor.git

## Features

- Adds three buttons to JupyterLab notebooks:
  - `AI Hint`
  - `Check My Code`
  - `Explain Output`
- Detects the selected notebook cell.
- Reads nearby Exercise/Challenge markdown context.
- Maps notebook tasks such as `Task A`, `Task B`, and `Task C` to the following
  student code cells.
- Sends notebook context to a server-side LLM proxy.
- Keeps the API key on the Jupyter server side, not in browser/frontend code.

## Requirements

Recommended local setup:

- Python 3.9 or newer
- JupyterLab 4.x
- Node.js 20.x
- npm 10.x
- Git
- An OpenAI-compatible API key

This project was tested with:

- Python 3.11
- JupyterLab 4.5
- Node.js 20
- npm 10
- Model: `gpt-5-mini-2025-08-07`

## Recommended Conda Environment

Create a separate environment so the extension does not affect your base Python
installation:

```powershell
conda create -n jl-ai-tutor python=3.11 nodejs=20 jupyterlab pip -c conda-forge
conda activate jl-ai-tutor
```

## Install from GitHub

Clone the repository:

```powershell
git clone https://github.com/yxie-hdi/jupyterlab-ai-tutor.git
cd jupyterlab-ai-tutor
```

Install the Python package and enable the server extension:

```powershell
pip install -e .
jupyter server extension enable jupyterlab_ai_tutor --sys-prefix
```

Install and build the JupyterLab frontend extension:

```powershell
npm install
npm run build:lib
jupyter labextension develop . --overwrite
jupyter labextension build . --development True --no-minimize
```

## Set Your API Key

Set the API key in the terminal session that starts JupyterLab.

PowerShell:

```powershell
$env:AI_TUTOR_LLM_API_KEY="your-api-key"
```

macOS/Linux shell:

```bash
export AI_TUTOR_LLM_API_KEY="your-api-key"
```

Optional settings:

```powershell
$env:AI_TUTOR_LLM_MODEL="gpt-5-mini-2025-08-07"
$env:AI_TUTOR_LLM_BASE_URL="https://api.openai.com/v1"
```

The default model is `gpt-5-mini-2025-08-07`. The backend uses GPT-5-compatible
request parameters, including `max_completion_tokens` and
`reasoning_effort`.

## Start JupyterLab

Start JupyterLab from the same terminal where the API key is set:

```powershell
jupyter lab
```

Open a notebook. The notebook toolbar should show:

- `AI Hint`
- `Check My Code`
- `Explain Output`

Select a cell, then click one of the buttons. The AI Tutor panel opens on the
right side of JupyterLab.

## How to Use the Buttons

`AI Hint`

Use this when you are unsure how to start a task. It can work even when the
selected code cell is empty because it uses the nearby exercise/task markdown.

`Check My Code`

Use this after writing some code in the selected cell. It works best when the
cell contains a real attempt. If the cell is empty, it will ask you to write a
small attempt first.

`Explain Output`

Use this after running the selected cell. It explains the output, chart, or
error shown under that notebook cell. If the cell has no saved output yet, it
will ask you to complete and run the selected cell, then click `Explain Output`
again.

## Notebook Structure

The current task detection logic works best with classroom notebooks that use a
structure like this:

```markdown
## Exercise 3: Convert units

**Task A**: Verify the conversion for the first row.
**Task B**: Calculate the average height and weight.
**Task C**: Find the tallest and shortest person.
```

Then place student code cells after the markdown task description. The extension
maps the following code cells to Task A, Task B, Task C by order.

For best accuracy, add a short task comment at the top of each student code
cell:

```python
# Task C: Tallest and shortest person
```

## Security Notes

- Do not commit API keys.
- Do not write API keys in notebook cells.
- Do not put API keys in frontend JavaScript/TypeScript files.
- The frontend never receives the API key.
- The backend reads `AI_TUTOR_LLM_API_KEY` from the Jupyter server process
  environment.

## Troubleshooting

If the buttons do not appear:

```powershell
jupyter labextension list
jupyter server extension list
```

If the LLM does not respond:

- Confirm `AI_TUTOR_LLM_API_KEY` is set in the same terminal that started
  JupyterLab.
- Confirm your API project has access to the configured model.
- Try the default model: `gpt-5-mini-2025-08-07`.
- Restart JupyterLab after changing environment variables.

If `Explain Output` says there is no output:

- Run the selected notebook cell first.
- Confirm the output appears under the cell.
- Click `Explain Output` again.

## Current Limitations

- Task detection is heuristic and should be tested with each course notebook.
- The extension is currently tuned for Exercise/Challenge-style classroom
  notebooks.
- This is a prototype, not a production JupyterHub deployment package yet.
