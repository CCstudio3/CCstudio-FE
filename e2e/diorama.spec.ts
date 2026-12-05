import { expect, test } from '@playwright/test';

test('complete mock workflow, navigation persistence, layers and authenticated download', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: '클릭하면 시작' }).click();
  await page.getByRole('button', { name: /노래 만들기/ }).click();
  await expect(page.getByRole('dialog', { name: '준비 중입니다' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /종이 디오라마/ }).click();
  await page.getByRole('button', { name: '확인했어요' }).click();
  await page.getByText('지브리풍', { exact: true }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'reference.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAMCAIAAADQ/GvKAAAAFUlEQVR4nGM8sSCFARtgwirKMJIlACc2AeTKQuPRAAAAAElFTkSuQmCC',
      'base64',
    ),
  });
  await expect(page.getByRole('img', { name: '업로드한 사진' })).toBeVisible();
  await expect(page.getByRole('button', { name: /시안 만들기/ })).toBeEnabled();
  const portrait = page.getByRole('button', { name: '세로', exact: true });
  const landscape = page.getByRole('button', { name: '가로', exact: true });
  await expect(portrait).toHaveAttribute('aria-pressed', 'true');
  await landscape.click();
  await expect(landscape).toHaveAttribute('aria-pressed', 'true');
  await portrait.click();
  await expect(portrait).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => {
    localStorage.removeItem('ccstudio.reference');
  });
  await page.reload();
  await expect(page.getByRole('img', { name: '업로드한 사진' })).toBeVisible();
  await expect(portrait).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('시안 꾸미기', { exact: true }).fill('바다 & 모래 <야자수>');
  await page.getByRole('link', { name: '처음 화면' }).click();
  await page.getByRole('button', { name: '클릭하면 시작' }).click();
  await page.getByRole('button', { name: /종이 디오라마/ }).click();
  await expect(page.getByLabel('시안 꾸미기', { exact: true })).toHaveValue('바다 & 모래 <야자수>');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: /시안 만들기/ }).click();
  await expect(portrait).toBeDisabled();
  await expect(page.getByRole('button', { name: /최종 설계도 생성/ })).toBeEnabled({
    timeout: 15000,
  });
  await expect(page.getByRole('img', { name: '시안 1', exact: true })).toBeVisible();
  await expect(page.getByLabel('시안 꾸미기', { exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: '구성품·추가·표정', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: '분위기', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: '옷차림', exact: true })).toBeDisabled();
  await expect(page.getByLabel('추가 요청', { exact: true })).toBeEnabled();
  await expect(page.getByLabel('현재 시안 정보')).toContainText('지브리풍');
  const disney = page.getByRole('button', { name: /디즈니풍/ });
  await expect(disney).toHaveText('디즈니풍');
  await disney.click();
  await expect(disney).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('현재 시안 정보')).toContainText('지브리풍');
  const sourceDraft = await page
    .getByRole('img', { name: '시안 1', exact: true })
    .getAttribute('src');
  await page.getByRole('button', { name: /최종 설계도 생성/ }).click();
  await page.getByRole('button', { name: '계속하기' }).click();
  await expect(page.getByRole('button', { name: '2번 · 중간' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('button', { name: '전체', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('img', { name: '설계도 기준 시안', exact: true })).toHaveAttribute(
    'src',
    sourceDraft!,
  );
  await expect(page.getByLabel('설계도 기준 시안 정보')).toContainText('지브리풍');
  await expect(page.getByText(/서 있는 레이어 3개 \+ 밑판 1개/)).toBeVisible();
  await page.getByRole('button', { name: '밑판', exact: true }).click();
  await expect(page.getByRole('img', { name: '밑판', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /전체 설계도 다시 생성/ })).toBeVisible();
  await page.getByRole('button', { name: '도면 1', exact: true }).click();
  const sheet = page.getByRole('img', { name: '인쇄 도면 1', exact: true });
  await expect(sheet).toBeVisible();
  await expect
    .poll(() => sheet.evaluate((img: HTMLImageElement) => img.naturalHeight > img.naturalWidth))
    .toBe(true);
  await page.getByRole('button', { name: '2번 · 중간' }).click();
  await expect(page.getByRole('img', { name: '2번 레이어', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '전체', exact: true }).click();
  await expect(page.getByRole('img', { name: '설계도 기준 시안', exact: true })).toHaveAttribute(
    'src',
    sourceDraft!,
  );
  await page.getByRole('button', { name: '2번 · 중간' }).click();
  await expect(page.getByText('지지대가 필요해요', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: '3번 · 뒷판' }).click();
  await expect(page.getByText('양옆 날개를 접어서 세워요', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: '2번 · 중간' }).click();
  await page.getByLabel('고치고 싶은 부분').fill('나무를 더 크게');
  await page.getByRole('button', { name: /설계도 다시 생성/ }).click();
  await expect(page.getByRole('button', { name: '이 설계도로 확정' })).toBeEnabled({
    timeout: 15000,
  });
  await expect(page.getByRole('img', { name: '2번 레이어', exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/blueprint.png' });
  await page.getByRole('button', { name: '이 설계도로 확정' }).click();
  await page.getByRole('button', { name: '확정', exact: true }).click();
  await expect(page.getByRole('heading', { name: '설계도가 완성됐어요' })).toBeVisible({
    timeout: 12000,
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: '설계도가 완성됐어요' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '설계도 다운로드', exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  await page.getByRole('button', { name: '처음 화면으로', exact: true }).click();
  await page.getByRole('button', { name: '클릭하면 시작' }).click();
  await page.getByRole('button', { name: /종이 디오라마/ }).click();
  await expect(page).toHaveURL(/\/diorama$/);
  await expect(page.getByRole('button', { name: /시안 만들기/ })).toBeDisabled();
  await expect(page.getByLabel('추가 요청', { exact: true })).toBeDisabled();
  await page.getByRole('button', { name: '관리자 호출', exact: true }).click();
  await expect(page.getByRole('dialog', { name: '관리자 호출' })).toContainText(
    '직원을 호출하였습니다.',
  );
  await page.getByRole('button', { name: '확인', exact: true }).click();
  await page.getByRole('button', { name: '다음: 설계도 보기' }).click();
  await expect(page).toHaveURL(/\/diorama\/blueprint$/);
  await expect(page.getByLabel('고치고 싶은 부분')).toBeDisabled();
  await page.getByRole('button', { name: '다음: 다운로드' }).click();
  await expect(page.getByRole('button', { name: '설계도 다운로드', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: /이전/ })).toHaveCount(0);
  await page.goto('/diorama/blueprint');
  await page.getByRole('button', { name: '이전: 시안 보기' }).click();
  await page.getByRole('button', { name: '이전: 프로그램 선택' }).click();
  await expect(page).toHaveURL(/\/programs$/);
  await page.goto('/diorama');
  await expect(page).toHaveURL(/\/diorama$/);
  expect(errors).toEqual([]);
});

test('guards direct routes and rejects unsupported uploads', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '클릭하면 시작' }).click();
  await expect(page.getByRole('heading', { name: '무엇을 만들어볼까요?' })).toBeVisible();
  await page.goto('/diorama/blueprint');
  await expect(page).toHaveURL('/programs');
  await page.getByRole('button', { name: /종이 디오라마/ }).click();
  await page.getByRole('button', { name: '확인했어요' }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'unsupported.heic',
    mimeType: 'image/heic',
    buffer: Buffer.from('unsupported'),
  });
  await expect(page.getByRole('status')).toContainText('JPG 또는 PNG');
  await expect(page.getByRole('img', { name: '업로드한 사진' })).toHaveCount(0);
});

test('administrator dialog traps focus, grants quota and resets the session', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '클릭하면 시작' }).click();
  await page.getByRole('button', { name: '관리자', exact: true }).click();
  const modal = page.getByRole('dialog', { name: '관리자', exact: true });
  await expect(modal).toBeVisible();
  await page.keyboard.press('Shift+Tab');
  await expect(modal.getByRole('button', { name: '←', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(modal.getByRole('button', { name: '1', exact: true })).toBeFocused();
  for (const digit of ['1', '2', '3', '4'])
    await modal.getByRole('button', { name: digit, exact: true }).click();
  await modal.getByRole('button', { name: '확인', exact: true }).click();
  await modal.getByRole('button', { name: '임시 최종본 +1', exact: true }).click();
  await expect(modal).toBeHidden();
  await page.getByRole('button', { name: '관리자', exact: true }).click();
  for (const digit of ['1', '2', '3', '4'])
    await modal.getByRole('button', { name: digit, exact: true }).click();
  await modal.getByRole('button', { name: '확인', exact: true }).click();
  await modal.getByRole('button', { name: '전체 초기화', exact: true }).click();
  const confirmation = page.getByRole('dialog', { name: '전체 초기화', exact: true });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button', { name: '초기화', exact: true }).click();
  await expect(page.getByRole('heading', { name: '무엇을 만들어볼까요?' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
