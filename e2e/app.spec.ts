import { expect, test, type Page } from '@playwright/test';

const cell = (page: Page, i: number) => page.locator(`[data-index="${i}"]`);

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('renders an 81-cell grid with the default puzzle', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Sudoku Solver' })).toBeVisible();
  await expect(page.getByRole('gridcell')).toHaveCount(81);
  await expect(cell(page, 2)).toHaveAttribute('data-value', '3');
});

test('enters, edits and erases digits from the keyboard', async ({ page }) => {
  await cell(page, 0).click();
  await page.keyboard.press('4');
  await expect(cell(page, 0)).toHaveAttribute('data-value', '4');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('5');
  await expect(cell(page, 1)).toHaveAttribute('data-value', '5');
  await page.keyboard.press('Backspace');
  await expect(cell(page, 1)).toHaveAttribute('data-value', '');
});

test('givens cannot be overwritten', async ({ page }) => {
  await cell(page, 2).click();
  await page.keyboard.press('9');
  await expect(cell(page, 2)).toHaveAttribute('data-value', '3');
});

test('highlights conflicting entries', async ({ page }) => {
  await cell(page, 0).click();
  await page.keyboard.press('3'); // 3 already in row 1
  await expect(cell(page, 0)).toHaveAttribute('data-conflict', 'true');
  await expect(cell(page, 2)).toHaveAttribute('data-conflict', 'true');
  await page.getByRole('button', { name: 'Validate' }).click();
  await expect(page.getByTestId('message')).toContainText('conflict');
});

test('number pad enters digits', async ({ page }) => {
  await cell(page, 0).click();
  await page.getByRole('button', { name: 'Enter 4' }).click();
  await expect(cell(page, 0)).toHaveAttribute('data-value', '4');
  await page.getByRole('button', { name: 'Erase cell' }).click();
  await expect(cell(page, 0)).toHaveAttribute('data-value', '');
});

for (const strategy of ['backtracking', 'mrv', 'forward-checking', 'constraint-propagation', 'dlx']) {
  test(`solves with ${strategy}`, async ({ page }) => {
    await page.selectOption('#strategy', strategy);
    await page.getByRole('button', { name: 'Solve', exact: true }).click();
    await expect(page.getByTestId('solve-status')).toHaveText('Solved');
    await expect(cell(page, 0)).toHaveAttribute('data-value', '4');
    await expect(page.locator('[data-value=""]')).toHaveCount(0);
  });
}

test('validates uniqueness and detects multiple solutions', async ({ page }) => {
  await page.getByRole('button', { name: 'Validate' }).click();
  await expect(page.getByTestId('stat-uniqueness')).toHaveText('Unique solution');
  await page.selectOption('#sample', 'multiple');
  await page.getByRole('button', { name: 'Validate' }).click();
  await expect(page.getByTestId('stat-uniqueness')).toHaveText('Multiple solutions');
});

test('reports unsolvable puzzles', async ({ page }) => {
  await page.selectOption('#sample', 'unsolvable');
  await page.getByRole('button', { name: 'Solve', exact: true }).click();
  await expect(page.getByTestId('solve-status')).toHaveText('No solution');
});

test('generates a rated puzzle', async ({ page }) => {
  await page.selectOption('#difficulty', 'hard');
  await page.getByRole('button', { name: 'Generate' }).click();
  await expect(page.getByTestId('stat-difficulty')).toHaveText('Hard');
  await expect(page.getByTestId('stat-uniqueness')).toHaveText('Unique solution');
});

test('rates the current puzzle', async ({ page }) => {
  await page.getByRole('button', { name: 'Rate difficulty' }).click();
  await expect(page.getByTestId('stat-difficulty')).toHaveText('Easy');
});

test('step-by-step visualization plays back the search', async ({ page }) => {
  await page.selectOption('#sample', 'inkala');
  await page.selectOption('#strategy', 'dlx');
  await page.getByRole('button', { name: 'Visualize' }).click();
  await expect(page.getByTestId('step-counter')).toBeVisible();
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Go to start' }).click();
  await expect(page.getByTestId('step-description')).toHaveText('Initial board');
  await page.getByRole('button', { name: 'Step forward' }).click();
  await expect(page.getByTestId('step-description')).toContainText('Try');
  await page.getByRole('button', { name: 'Step back' }).click();
  await expect(page.getByTestId('step-description')).toHaveText('Initial board');
  await page.getByRole('button', { name: 'Go to end' }).click();
  await page.getByRole('button', { name: 'Keep solution' }).click();
  await expect(page.locator('[data-value=""]')).toHaveCount(0);
});

test('imports and exports puzzle strings', async ({ page }) => {
  const puzzle = '4.....8.5.3..........7......2.....6.....8.4......1.......6.3.7.5..2.....1.4......';
  await page.fill('#import', puzzle);
  await page.getByRole('button', { name: 'Load' }).click();
  await expect(page.getByTestId('export')).toHaveText(puzzle);
  await expect(cell(page, 0)).toHaveAttribute('data-value', '4');
});

test('reset keeps givens and clear empties the board', async ({ page }) => {
  await cell(page, 0).click();
  await page.keyboard.press('4');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(cell(page, 0)).toHaveAttribute('data-value', '');
  await expect(cell(page, 2)).toHaveAttribute('data-value', '3');
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.locator('[data-value=""]')).toHaveCount(81);
});

test('board persists across reloads', async ({ page }) => {
  await cell(page, 0).click();
  await page.keyboard.press('4');
  await page.reload();
  await expect(cell(page, 0)).toHaveAttribute('data-value', '4');
});

test('long searches run off the main thread and can be cancelled', async ({ page }) => {
  test.setTimeout(60_000);
  await page.selectOption('#sample', 'anti-brute-force');
  await page.selectOption('#strategy', 'backtracking');
  await page.getByRole('button', { name: 'Solve', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByTestId('message')).toHaveText('Cancelled.');
  await page.selectOption('#strategy', 'dlx');
  await page.getByRole('button', { name: 'Solve', exact: true }).click();
  await expect(page.getByTestId('solve-status')).toHaveText('Solved');
});
