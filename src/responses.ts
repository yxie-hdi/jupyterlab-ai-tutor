import { NotebookTutorContext } from './context';

export type TutorAction = 'hint' | 'check' | 'explain';

export function makePlaceholderResponse(action: TutorAction, context: NotebookTutorContext): string {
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

function makeHint(context: NotebookTutorContext): string {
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

function checkCode(context: NotebookTutorContext): string {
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

function explainOutput(context: NotebookTutorContext): string {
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
