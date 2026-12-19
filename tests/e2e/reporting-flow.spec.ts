import { config as loadEnv } from 'dotenv';
import { expect, test } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { closeDb, getDb } from '@/db';
import { reports } from '@/db/schema';
import { SEED_STUDIES, seedDatabase } from '@/db/seed';

loadEnv({ path: '.env.local' });
loadEnv();

const E2E_STUDY_ID = 'study-08';
const E2E_KEYBOARD_STUDY_ID = 'study-02';
const E2E_CHECKS_STUDY_ID = 'study-03';

async function resetE2eStudy(studyId: string) {
  const db = getDb();
  const seed = SEED_STUDIES.find((s) => s.id === studyId)!;
  await db
    .update(reports)
    .set({
      status: seed.report.status,
      content: seed.report.content,
      version: seed.report.version,
      signedAt: seed.report.signedAt,
      updatedAt: seed.report.updatedAt,
    })
    .where(eq(reports.studyId, studyId));
}

async function resetAllE2eStudies() {
  await resetE2eStudy(E2E_STUDY_ID);
  await resetE2eStudy(E2E_KEYBOARD_STUDY_ID);
  await resetE2eStudy(E2E_CHECKS_STUDY_ID);
}

test.describe('Radiology Reporting Workspace E2E', () => {
  test.beforeAll(async () => {
    await seedDatabase();
    await resetAllE2eStudies();
  });

  test.afterAll(async () => {
    await resetAllE2eStudies();
    await closeDb();
  });

  test('worklist lists statuses, opens study, edits rich text + key images, protects against accidental delete, and restores on reload', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto('/');

    // Worklist renders seeded studies across all three statuses
    await expect(page.getByRole('heading', { name: 'Radiology reporting' })).toBeVisible();
    const table = page.locator('table');
    await expect(table.getByRole('link', { name: 'XR Right Ankle 3 Views' })).toBeVisible();
    await expect(table.getByRole('link', { name: 'MRI Right Knee without contrast' })).toBeVisible();
    await expect(table.getByRole('link', { name: 'MRI Lumbar Spine without contrast' })).toBeVisible();

    // Open target unread study
    await table.getByRole('link', { name: 'XR Right Ankle 3 Views' }).click();
    await expect(page).toHaveURL(`/studies/${E2E_STUDY_ID}`);
    await expect(page.getByRole('heading', { name: 'XR Right Ankle 3 Views' })).toBeVisible();

    // Edit findings in TipTap rich-text editor
    const editor = page.locator('.ProseMirror');
    await expect(editor).toBeVisible();
    await editor.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(
      'Lateral malleolar soft tissue swelling of the right ankle without displaced fracture.',
    );

    // Insert two key images from the diagnostic film rail
    await page.locator('[data-insert-image-id="img-08-1"]').click();
    await page.locator('[data-insert-image-id="img-08-2"]').click();

    const keyBlocks = page.locator('[data-key-image-block]');
    await expect(keyBlocks).toHaveCount(2);

    // Edit inline caption of first key image
    const firstCaption = keyBlocks.nth(0).locator('[data-key-image-caption]');
    await firstCaption.fill('AP right ankle view showing lateral swelling.');
    await firstCaption.press('Enter');

    // Type additional text ABOVE the key images first to prove live getPos() tracking works
    await editor.locator('p').first().click();
    await page.keyboard.type('Updated clinical context. ');

    // Move second key image above the first key image
    await keyBlocks.nth(1).getByRole('button', { name: 'Move key image up' }).click();
    await expect(keyBlocks.nth(0)).toHaveAttribute('data-image-id', 'img-08-2');
    await expect(keyBlocks.nth(1)).toHaveAttribute('data-image-id', 'img-08-1');

    // Backspacing immediately after the final key image selects it rather than silently deleting it
    await editor.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Backspace');
    await expect(keyBlocks).toHaveCount(2);

    // Wait for autosave to settle as Saved
    await expect(page.locator('[data-save-status="saved"]').first()).toBeVisible({
      timeout: 10_000,
    });

    // Full reload must restore exact text, moved key image order, and edited caption
    await page.reload();
    await expect(page.locator('.ProseMirror')).toContainText(
      'Lateral malleolar soft tissue swelling of the right ankle without displaced fracture.',
    );
    const reloadedBlocks = page.locator('[data-key-image-block]');
    await expect(reloadedBlocks).toHaveCount(2);
    await expect(reloadedBlocks.nth(0)).toHaveAttribute('data-image-id', 'img-08-2');
    await expect(reloadedBlocks.nth(1)).toHaveAttribute('data-image-id', 'img-08-1');
    await expect(
      reloadedBlocks.nth(1).locator('[data-key-image-caption]'),
    ).toHaveValue('AP right ankle view showing lateral swelling.');

    // Return to worklist without losing work; study status is now Draft
    await page.getByRole('button', { name: 'Worklist' }).click();
    await expect(page).toHaveURL('/');
    const row = page.locator(`tr[data-study-id="${E2E_STUDY_ID}"]`);
    await expect(row).toContainText('Draft');
  });

  test('preserves local edits when save fails and recovers on Retry save', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto(`/studies/${E2E_STUDY_ID}`);
    await expect(page.locator('.ProseMirror')).toBeVisible();

    let shouldFail = true;
    await page.route(`**/api/studies/${E2E_STUDY_ID}/report`, async (route) => {
      if (shouldFail && route.request().method() === 'PATCH') {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            error: {
              code: 'DATABASE_UNAVAILABLE',
              message: 'Simulated storage interruption.',
            },
          }),
        });
        return;
      }
      await route.continue();
    });

    const editor = page.locator('.ProseMirror');
    await editor.locator('p').last().click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(' Preserved across simulated failure.');

    await expect(page.locator('[data-save-error-banner]')).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.locator('[data-save-error-banner]')).toContainText(
      'Simulated storage interruption.',
    );
    await expect(editor).toContainText('Preserved across simulated failure.');

    // Unblock API and retry save
    shouldFail = false;
    await page.getByRole('button', { name: 'Retry save' }).click();
    await expect(page.locator('[data-save-error-banner]')).toBeHidden({
      timeout: 10_000,
    });
    await expect(page.locator('[data-save-status="saved"]').first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test('detects multi-tab conflict without silently overwriting and allows comparing and loading latest', async ({
    browser,
  }) => {
    const contextA = await browser.newContext({
      viewport: { width: 1280, height: 860 },
    });
    const contextB = await browser.newContext({
      viewport: { width: 1280, height: 860 },
    });
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      await Promise.all([
        pageA.goto(`/studies/${E2E_STUDY_ID}`),
        pageB.goto(`/studies/${E2E_STUDY_ID}`),
      ]);

      await expect(pageA.locator('.ProseMirror')).toBeVisible();
      await expect(pageB.locator('.ProseMirror')).toBeVisible();

      // Tab A edits and saves
      await pageA.locator('.ProseMirror p').last().click();
      await pageA.keyboard.press('Control+End');
      await pageA.keyboard.type(' Authoritative edit from Tab A.');
      await expect(pageA.locator('[data-save-status="saved"]').first()).toBeVisible({
        timeout: 10_000,
      });

      // Tab B (holding stale version) edits -> server rejects with 409 Conflict
      await pageB.locator('.ProseMirror p').last().click();
      await pageB.keyboard.press('Control+End');
      await pageB.keyboard.type(' Competing edit from Tab B.');

      const banner = pageB.locator('[data-conflict-banner]');
      await expect(banner).toBeVisible({ timeout: 10_000 });
      await expect(
        pageB.getByRole('button', { name: 'Worklist' }),
      ).toBeDisabled();
      await expect(pageB.locator('.ProseMirror')).toContainText(
        'Competing edit from Tab B.',
      );

      // Compare shows both tabs' lines
      await banner.getByRole('button', { name: 'Compare' }).click();
      await expect(banner).toContainText('Authoritative edit from Tab A.');
      await expect(banner).toContainText('Competing edit from Tab B.');

      // Load latest adopts Tab A's saved version cleanly and re-enables Worklist
      await banner.getByRole('button', { name: 'Load latest' }).click();
      await expect(banner).toBeHidden();
      await expect(
        pageB.getByRole('button', { name: 'Worklist' }),
      ).toBeEnabled();
      await expect(pageB.locator('.ProseMirror')).toContainText(
        'Authoritative edit from Tab A.',
      );
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });

  test('flags deterministic laterality mismatch, signs report immutably, and server refuses edits after signing', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });

    // Check pre-seeded laterality contradiction on study-01 (Right Knee with "left" in Impression)
    await page.goto('/studies/study-01');
    const lateralityBtn = page.locator('[data-laterality-status="warning"]').first();
    await expect(lateralityBtn).toBeVisible();
    await lateralityBtn.click();
    await expect(page.getByText(/Possible laterality mismatch/i)).toBeVisible();

    // Sign E2E_STUDY_ID (ensure at least one key image exists so post-sign lock assertion is self-contained)
    await page.goto(`/studies/${E2E_STUDY_ID}`);
    await expect(page.locator('.ProseMirror')).toBeVisible();
    if ((await page.locator('[data-key-image-block]').count()) === 0) {
      await page.locator('[data-insert-image-id="img-08-1"]').click();
      await expect(page.locator('[data-key-image-block]')).toHaveCount(1);
    }
    await page.getByRole('button', { name: 'Sign report' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Confirm report signature' }),
    ).toBeVisible();
    await page.getByRole('button', { name: /Confirm and sign|Sign anyway/i }).click();

    await expect(page.locator('[data-signed-banner]')).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByRole('toolbar', { name: 'Report formatting' })).toHaveCount(0);
    // Immediately after signing (before any reload), key image inputs & remove buttons must be gone
    await expect(page.locator('[data-key-image-caption]')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Remove key image from report' }),
    ).toHaveCount(0);

    // Direct API mutation on signed report MUST be rejected with 409 REPORT_SIGNED
    const apiRes = await page.request.patch(`/api/studies/${E2E_STUDY_ID}/report`, {
      data: {
        expectedVersion: 99,
        content: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Tampered' }] }],
        },
      },
    });
    expect(apiRes.status()).toBe(409);
    const body = await apiRes.json();
    expect(body.error.code).toBe('REPORT_SIGNED');
  });

  test('adapts cleanly to narrow split-screen and compact mobile viewports with lightbox navigation', async ({
    page,
  }) => {
    // Narrow split-screen (768px): collapsible horizontal dark filmstrip + no horizontal overflow
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto('/studies/study-01');
    await expect(page.locator('.ProseMirror')).toBeVisible();
    await expect(page.getByText('Study images (4)').first()).toBeVisible();

    const narrowOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(narrowOverflow).toBe(false);

    // Open Lightbox from ribbon and close with Escape
    await page.getByRole('button', { name: 'View' }).first().click();
    const lightbox = page.getByRole('dialog', { name: /Study image viewer/i });
    await expect(lightbox).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(lightbox.getByText('2/4')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(lightbox).toBeHidden();

    // Compact mobile (375x667): segmented Report / Images tabs, bottom clearance, viewport-safe modals, no overflow
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(page.getByRole('tab', { name: 'Report' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Images (4)' })).toBeVisible();
    await page.getByRole('tab', { name: 'Images (4)' }).click();
    await expect(
      page.locator('[data-film-mode="mobile-grid"]').getByText('Sagittal T2 FS'),
    ).toBeVisible();

    const mobileImagesBottomGap = await page.evaluate(() => {
      const panel = document.getElementById('workspace-images-panel');
      const articles = panel?.querySelectorAll('article');
      if (!panel || !articles || articles.length === 0) return 0;
      const last = articles[articles.length - 1]!;
      panel.scrollTop = panel.scrollHeight;
      const panelRect = panel.getBoundingClientRect();
      const lastRect = last.getBoundingClientRect();
      return Math.round(panelRect.bottom - lastRect.bottom);
    });
    expect(mobileImagesBottomGap).toBeGreaterThanOrEqual(24);

    // Shortcuts modal & Sign dialog must never touch top/bottom edges of compact 375x667 mobile viewport
    await page.locator('button[aria-label="Keyboard shortcuts"]').last().click();
    const mobileShortcutsCard = page
      .getByRole('dialog', { name: 'Editor keyboard shortcuts' })
      .locator('> div');
    await expect(mobileShortcutsCard).toBeVisible();
    const shortcutsBox = await mobileShortcutsCard.boundingBox();
    expect(shortcutsBox).toBeTruthy();
    expect(shortcutsBox!.y).toBeGreaterThanOrEqual(20);
    expect(shortcutsBox!.y + shortcutsBox!.height).toBeLessThanOrEqual(667 - 20);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Sign report' }).click();
    const mobileSignCard = page
      .getByRole('dialog', { name: 'Confirm report signature' })
      .locator('> div');
    await expect(mobileSignCard).toBeVisible();
    const signBox = await mobileSignCard.boundingBox();
    expect(signBox).toBeTruthy();
    expect(signBox!.y).toBeGreaterThanOrEqual(20);
    expect(signBox!.y + signBox!.height).toBeLessThanOrEqual(667 - 20);
    await page.keyboard.press('Escape');

    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(mobileOverflow).toBe(false);

    // Long signed report (study-06) must scroll vertically so the bottom Impression is reachable
    await page.setViewportSize({ width: 1280, height: 760 });
    await page.goto('/studies/study-06');
    await expect(page.locator('[data-signed-banner]')).toBeVisible();
    const impressionHeading = page.locator('.ProseMirror h2', { hasText: 'Impression' });
    await impressionHeading.scrollIntoViewIfNeeded();
    await expect(impressionHeading).toBeInViewport();
  });

  test('completes full keyboard-only reporting flow from worklist to signed report without mouse clicks', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto('/');
    await expect(page.locator(`tr[data-study-id="${E2E_KEYBOARD_STUDY_ID}"]`)).toBeVisible();

    // Filter worklist, select study, and open strictly via keyboard
    await page.keyboard.press('/');
    await page.keyboard.type('ACC-2026-0102');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(`/studies/${E2E_KEYBOARD_STUDY_ID}`);
    const editor = page.locator('.ProseMirror');
    await expect(editor).toBeVisible();
    await expect(editor).toBeFocused();

    // Type findings immediately without clicking the editor
    await page.keyboard.type(
      'Lungs are clear bilaterally without focal consolidation or pleural effusion.',
    );
    await expect(editor).toContainText(
      'Lungs are clear bilaterally without focal consolidation or pleural effusion.',
    );

    // Insert key image at cursor via Ctrl+Shift+K and numeric shortcut 1
    await page.keyboard.press('Control+Shift+K');
    await expect(
      page.getByRole('dialog', { name: 'Insert key image at cursor' }),
    ).toBeVisible();
    await page.keyboard.press('1');

    const keyBlocks = page.locator('[data-key-image-block]');
    await expect(keyBlocks).toHaveCount(1);
    await expect(keyBlocks.first()).toHaveAttribute('data-image-id', 'img-02-1');

    // Backspace selects key image safely; Alt+ArrowUp moves it above the Findings paragraph
    await page.keyboard.press('Backspace');
    await expect(keyBlocks).toHaveCount(1);
    await page.keyboard.press('Alt+ArrowUp');
    const movedAboveFindings = await page.evaluate(() => {
      const blocks = Array.from(document.querySelectorAll('.ProseMirror > *'));
      const imgIdx = blocks.findIndex(
        (el) =>
          el.hasAttribute('data-key-image-block') ||
          Boolean(el.querySelector('[data-key-image-block]')),
      );
      const textIdx = blocks.findIndex((el) =>
        (el.textContent || '').includes('Lungs are clear bilaterally'),
      );
      return imgIdx >= 0 && textIdx >= 0 && imgIdx < textIdx;
    });
    expect(movedAboveFindings).toBe(true);

    // Escape leaves editor focus so '?' opens and closes the shortcuts modal
    await page.keyboard.press('Escape');
    await page.keyboard.press('?');
    await expect(
      page.getByRole('dialog', { name: 'Editor keyboard shortcuts' }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(
      page.getByRole('dialog', { name: 'Editor keyboard shortcuts' }),
    ).toBeHidden();

    // Open and control PACS Lightbox strictly via keyboard (Ctrl+Shift+V -> Z/W/I/0 -> Esc)
    await page.keyboard.press('Control+Shift+V');
    const kbLightbox = page.getByRole('dialog', { name: /Study image viewer/i });
    await expect(kbLightbox).toBeVisible();
    await page.keyboard.press('z');
    await expect(kbLightbox.locator('[data-lightbox-zoom]')).toHaveAttribute(
      'data-lightbox-zoom',
      '1.5',
    );
    await page.keyboard.press('w');
    await expect(kbLightbox.locator('[data-lightbox-contrast]')).toHaveAttribute(
      'data-lightbox-contrast',
      'high',
    );
    await page.keyboard.press('i');
    await expect(kbLightbox.locator('[data-lightbox-invert]')).toHaveAttribute(
      'data-lightbox-invert',
      'true',
    );
    await page.keyboard.press('0');
    await expect(kbLightbox.locator('[data-lightbox-zoom]')).toHaveAttribute(
      'data-lightbox-zoom',
      '1',
    );
    await expect(kbLightbox.locator('[data-lightbox-invert]')).toHaveAttribute(
      'data-lightbox-invert',
      'false',
    );
    await page.keyboard.press('Escape');
    await expect(kbLightbox).toBeHidden();

    // Sign report strictly via keyboard (Ctrl+Shift+Enter -> Tab from safe Cancel -> Enter)
    await page.keyboard.press('Control+Shift+Enter');
    const signDialog = page.getByRole('dialog', {
      name: 'Confirm report signature',
    });
    await expect(signDialog).toBeVisible();
    await expect(signDialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(
      signDialog.getByRole('button', { name: /Confirm and sign|Sign anyway/i }),
    ).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page.locator('[data-signed-banner]')).toBeVisible({
      timeout: 10_000,
    });

    // Next unread study shortcut (Alt+ArrowRight) jumps straight to the next unread case
    const nextUnreadBtn = page.locator('[data-next-unread-study]');
    await expect(nextUnreadBtn).toBeVisible();
    const nextUnreadId = await nextUnreadBtn.getAttribute('data-next-unread-study');
    expect(nextUnreadId).toBeTruthy();
    await page.keyboard.press('Alt+ArrowRight');
    await expect(page).toHaveURL(`/studies/${nextUnreadId}`);

    // Return to worklist via Alt+ArrowLeft and verify Signed badge
    await page.keyboard.press('Alt+ArrowLeft');
    await expect(page).toHaveURL('/');
    await expect(
      page.locator(`tr[data-study-id="${E2E_KEYBOARD_STUDY_ID}"]`),
    ).toContainText('Signed');
  });

  test('serves favicon, enforces pointer cursors, syncs worklist URL params, handles 404, updates tab title, and live-syncs worklist via BroadcastChannel', async ({
    browser,
  }) => {
    await resetE2eStudy(E2E_STUDY_ID);

    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const worklistPage = await context.newPage();

    try {
      await worklistPage.goto('/');
      await expect(
        worklistPage.locator(`tr[data-study-id="${E2E_STUDY_ID}"]`),
      ).toContainText('Unread');

      // 1. Favicon icon link exists and serves 200 image/svg+xml; API exposes observability headers
      const iconHref = await worklistPage
        .locator('link[rel="icon"]')
        .first()
        .getAttribute('href');
      expect(iconHref).toBeTruthy();
      const iconRes = await worklistPage.request.get(iconHref!);
      expect(iconRes.status()).toBe(200);
      expect(iconRes.headers()['content-type']).toContain('image/svg+xml');

      const healthRes = await worklistPage.request.get('/api/health');
      expect(healthRes.status()).toBe(200);
      expect(healthRes.headers()['x-request-id']).toBeTruthy();
      expect(healthRes.headers()['server-timing']).toMatch(/^app;dur=\d+\.\d$/);

      // 2. Grounded footer, reading queue progress bar, and live Scout Preview update on ArrowDown
      await expect(worklistPage.locator('footer')).toContainText(
        'PostgreSQL connected',
      );
      await expect(worklistPage.locator('footer')).toContainText(
        'Synthetic mock dataset — no PHI',
      );
      await expect(
        worklistPage.getByRole('progressbar', { name: 'Signed reports progress' }),
      ).toBeVisible();
      const scoutPreview = worklistPage.locator('[data-scout-preview]');
      await expect(scoutPreview).toBeVisible();
      const firstPreviewId = await scoutPreview.getAttribute('data-scout-preview');
      await worklistPage.keyboard.press('ArrowDown');
      await expect(scoutPreview).not.toHaveAttribute(
        'data-scout-preview',
        firstPreviewId ?? '',
      );

      // 2b. Dark Reading-Room default + Light/Dark theme toggle persisted across reload
      await expect(worklistPage.locator('html')).toHaveAttribute(
        'data-theme',
        'dark',
      );
      await worklistPage.locator('[data-theme-toggle]').first().click();
      await expect(worklistPage.locator('html')).toHaveAttribute(
        'data-theme',
        'light',
      );
      await worklistPage.reload();
      await expect(worklistPage.locator('html')).toHaveAttribute(
        'data-theme',
        'light',
      );
      await worklistPage.locator('[data-theme-toggle]').first().click();
      await expect(worklistPage.locator('html')).toHaveAttribute(
        'data-theme',
        'dark',
      );

      // 3. Enabled buttons and tabs enforce cursor: pointer (Tailwind v4 regression guard)
      const worklistCursors = await worklistPage.evaluate(() => {
        const shortcutsBtn = document.querySelector<HTMLElement>(
          'header button[aria-label="Keyboard shortcuts"]',
        );
        const tabBtn = document.querySelector<HTMLElement>('[role="tab"]');
        const refreshBtn = document.querySelector<HTMLElement>(
          'button[aria-label="Refresh study worklist"]',
        );
        return {
          shortcuts: shortcutsBtn ? getComputedStyle(shortcutsBtn).cursor : null,
          tab: tabBtn ? getComputedStyle(tabBtn).cursor : null,
          refresh: refreshBtn ? getComputedStyle(refreshBtn).cursor : null,
        };
      });
      expect(worklistCursors).toEqual({
        shortcuts: 'pointer',
        tab: 'pointer',
        refresh: 'pointer',
      });

      // 4. Filter & search sync to URL query params and persist across reload
      await worklistPage.getByRole('tab', { name: /^Draft\b/ }).click();
      await expect(worklistPage).toHaveURL(/\?status=draft$/);

      const searchInput = worklistPage.getByRole('searchbox', {
        name: 'Filter studies',
      });
      await searchInput.fill('Knee');
      await expect(worklistPage).toHaveURL(/\?status=draft&q=Knee$/);

      await worklistPage.reload();
      await expect(
        worklistPage.getByRole('tab', { name: /^Draft\b/ }),
      ).toHaveAttribute('aria-selected', 'true');
      await expect(
        worklistPage.getByRole('searchbox', { name: 'Filter studies' }),
      ).toHaveValue('Knee');
      await expect(
        worklistPage.locator('tr[data-study-id="study-01"]'),
      ).toBeVisible();

      // Invalid URL query params degrade safely without breaking the queue
      await worklistPage.goto('/?status=invalid&sort=unknown');
      await expect(
        worklistPage.getByRole('tab', { name: /^All\b/ }),
      ).toHaveAttribute('aria-selected', 'true');
      await expect(worklistPage.locator('table tbody tr')).toHaveCount(10);

      // 5. Custom 404 route offers clear recovery back to worklist
      const notFoundPage = await context.newPage();
      const notFoundRes = await notFoundPage.goto('/non-existent-clinical-route');
      expect(notFoundRes?.status()).toBe(404);
      await expect(
        notFoundPage.getByRole('heading', { name: 'Page not found' }),
      ).toBeVisible();
      await notFoundPage.getByRole('link', { name: 'Back to worklist' }).click();
      await expect(notFoundPage).toHaveURL('/');
      await notFoundPage.close();

      // 6. Live cross-tab BroadcastChannel sync + dynamic study document.title + clinical letterhead + Lightbox PACS tools + workspace button cursors
      const editorPage = await context.newPage();
      await editorPage.goto(`/studies/${E2E_STUDY_ID}`);
      await expect(editorPage.locator('.ProseMirror')).toBeVisible();
      await expect(editorPage).toHaveTitle(/XR Right Ankle 3 Views.*ACC-2026-0108/);
      await expect(editorPage.locator('[data-report-letterhead]')).toContainText(
        'ACC-2026-0108',
      );
      await expect(
        editorPage.locator('[data-document-stamp="unread"]'),
      ).toBeVisible();

      // Test Lightbox Zoom & Invert grayscale controls
      await editorPage
        .locator('[data-film-mode="desktop-rail"]')
        .getByRole('button', { name: 'View', exact: true })
        .first()
        .click();
      const lightbox = editorPage.getByRole('dialog', {
        name: /Study image viewer/i,
      });
      await expect(lightbox).toBeVisible();
      await lightbox.locator('[data-lightbox-zoom]').click();
      await expect(lightbox.locator('[data-lightbox-zoom]')).toHaveAttribute(
        'data-lightbox-zoom',
        '1.5',
      );
      await lightbox.locator('[data-lightbox-invert]').click();
      await expect(lightbox.locator('[data-lightbox-invert]')).toHaveAttribute(
        'data-lightbox-invert',
        'true',
      );
      await editorPage.keyboard.press('Escape');
      await expect(lightbox).toBeHidden();

      const workspaceCursors = await editorPage.evaluate(() => {
        const backBtn = Array.from(document.querySelectorAll('button')).find(
          (b) => b.textContent?.trim() === 'Worklist',
        );
        const signBtn = Array.from(document.querySelectorAll('button')).find(
          (b) => b.textContent?.trim() === 'Sign report',
        );
        const boldBtn = document.querySelector<HTMLElement>(
          'button[aria-label="Bold (Ctrl+B)"]',
        );
        return {
          back: backBtn ? getComputedStyle(backBtn).cursor : null,
          sign: signBtn ? getComputedStyle(signBtn).cursor : null,
          bold: boldBtn ? getComputedStyle(boldBtn).cursor : null,
        };
      });
      expect(workspaceCursors).toEqual({
        back: 'pointer',
        sign: 'pointer',
        bold: 'pointer',
      });

      // Edit study-08 in Tab 2 -> Tab 1's worklist flips live from Unread to Draft without reloading
      await editorPage.locator('.ProseMirror').click();
      await editorPage.keyboard.type('Live BroadcastChannel worklist sync.');
      await expect(
        editorPage.locator('[data-save-status="saved"]').first(),
      ).toBeVisible({ timeout: 10_000 });
      await expect(
        worklistPage.locator(`tr[data-study-id="${E2E_STUDY_ID}"]`),
      ).toContainText('Draft', { timeout: 5_000 });
    } finally {
      await context.close();
      await resetE2eStudy(E2E_STUDY_ID);
    }
  });

  test('runs deterministic advisory clinical checks (anatomy, sex, contrast, placeholders) with Locate highlight and Confirm/Undo workflow', async ({
    page,
  }) => {
    await resetE2eStudy(E2E_CHECKS_STUDY_ID);
    await page.setViewportSize({ width: 1440, height: 900 });

    try {
      await page.goto(`/studies/${E2E_CHECKS_STUDY_ID}`);
      const editor = page.locator('.ProseMirror');
      await expect(editor).toBeVisible();

      // Untouched unread MRI Brain starts completely clean
      const checksBtn = page
        .locator('[data-clinical-checks-status]')
        .first();
      await expect(checksBtn).toHaveAttribute('data-clinical-checks-status', 'ok');
      await expect(checksBtn).toContainText('Checks OK');

      // Typing "Right knee, with pain and problems." surfaces the inline clinical check banner + header Verify badge
      await page.keyboard.type('Right knee, with pain and problems.');
      await expect(checksBtn).toHaveAttribute(
        'data-clinical-checks-status',
        'verify',
      );
      await expect(checksBtn).toContainText('Verify: 1');

      const inlineBanner = page.locator('[data-clinical-check-banner]');
      await expect(inlineBanner).toBeVisible();
      await expect(inlineBanner).toContainText(/Verify anatomy in Findings/i);

      // Locate from inline banner highlights block AND selects exact matched term ("knee")
      await inlineBanner.getByRole('button', { name: 'Locate' }).click();
      await expect(
        page.locator('.ProseMirror [data-locate-highlighted="true"]'),
      ).toContainText('Right knee, with pain and problems.');
      const selectedTerm = await page.evaluate(
        () => window.getSelection()?.toString().toLowerCase() ?? '',
      );
      expect(selectedTerm).toBe('knee');

      // Wait for draft save, then open full panel via Ctrl+Shift+L
      await expect(
        page.locator('[data-save-status="saved"]').first(),
      ).toBeVisible({ timeout: 10_000 });

      await page.keyboard.press('Control+Shift+L');
      const panel = page.locator('[data-clinical-checks-panel]');
      await expect(panel).toBeVisible();
      await expect(inlineBanner).toBeHidden();
      await expect(panel.locator('[data-check-category="anatomy"]')).toContainText(
        /Verify anatomy in Findings/i,
      );
      await expect(panel).toContainText(/Impression section is empty/i);

      // Confirm acknowledges the warning -> clears Verify badge & persists across reload
      await panel
        .locator('[data-check-category="anatomy"]')
        .getByRole('button', { name: 'Confirm' })
        .click();
      await expect(checksBtn).toHaveAttribute(
        'data-clinical-checks-status',
        'notes',
      );
      await expect(panel).toContainText('Confirmed as intended (1)');

      await page.reload();
      await expect(page.locator('.ProseMirror')).toBeVisible();
      await expect(checksBtn).toHaveAttribute(
        'data-clinical-checks-status',
        'notes',
      );
      await expect(inlineBanner).toBeHidden();

      await page.getByRole('button', { name: 'Sign report' }).click();
      const signDialog = page.getByRole('dialog', {
        name: 'Confirm report signature',
      });
      await expect(signDialog).toBeVisible();
      await expect(
        signDialog.getByRole('button', { name: 'Confirm and sign' }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(signDialog).toBeHidden();

      // Re-open panel and Undo restores the unconfirmed verify warning
      await checksBtn.click();
      await expect(panel).toBeVisible();
      await panel
        .getByRole('button', { name: /Confirmed as intended \(1\)/i })
        .click();
      await panel.getByRole('button', { name: 'Undo' }).click();
      await expect(checksBtn).toHaveAttribute(
        'data-clinical-checks-status',
        'verify',
      );

      // Additional deterministic checks (sex×anatomy, contrast, [TBD], 45 cm scale, orphan Figure 2)
      await editor.locator('p').nth(1).click();
      await page.keyboard.press('End');
      await page.keyboard.type(
        ' Mildly enlarged prostate gland measuring 45 cm. Following IV contrast administration, see Figure 2 [TBD].',
      );

      await expect(panel.locator('[data-check-category="sex_anatomy"]')).toBeVisible();
      await expect(
        panel.locator('[data-check-category="modality_contrast"]'),
      ).toBeVisible();
      await expect(panel).toContainText('[TBD]');
      await expect(panel).toContainText('45 cm');
      await expect(panel).toContainText('Figure 2');
    } finally {
      await resetE2eStudy(E2E_CHECKS_STUDY_ID);
    }
  });
});
