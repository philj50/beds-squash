import { expect, test } from '@playwright/test';
import { renderBoard, renderDraw, type TournamentData } from '../../src/lib/sportmgr';

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: 'beds_cookies', value: 'essential', url: baseURL! }]);
});

async function open(page: import('@playwright/test').Page, path = '') {
  await page.goto(path.replace(/^\//, '') || './', { waitUntil: 'domcontentloaded' });
}

const clubs = [
  'Bedford Bulls',
  'Biggleswade Squash Club',
  'Carlton Squash Club',
  'Club Towers',
  'David Lloyd Squash',
  'Flitwick Squash Club',
  'John Bunyan Sports & Fitness',
  'Leighton Leisure Centre',
  'Luton & Dunstable Squash Club',
  'Lewsey Sports Park',
  'Mowsbury Golf & Squash Club',
  'Open University Squash Club',
  'Saxon Pool & Leisure Centre',
  'Shenley Leisure Squash',
];

test.describe('Public pages', () => {
  test('home shows the news, the next event, and the main links', async ({ page }) => {
    // An admin can change the front page at any time, so this test makes its own choice.
    await page.route('**/rest/v1/rpc/news_front_page*', (route) =>
      route.fulfill({ json: [{ slug: '2026-10-10-beds-closed-sponsors', on_front: true }], headers: { 'access-control-allow-origin': '*' } }),
    );
    await open(page);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Squash in Bedfordshire');
    await expect(page.locator('.news-card--large').getByRole('link', { name: 'Confirmed sponsors for the Beds County Closed' })).toBeVisible();
    await expect(page.locator('[data-home-news] [data-home-card]:not([hidden])')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Simon Bloomfield beat David Gibson in Division 2' })).toBeHidden();
    await expect(page.locator('[data-home-events]').getByRole('link', { name: 'Junior County Closed' })).toHaveCount(0);
    await expect(page.locator('[data-home-events]').getByRole('link', { name: 'Bedfordshire County Closed Championships 2027' })).toBeVisible();
    await expect(page.locator('[data-home-events]').getByRole('link', { name: 'Winter League 2026/27 begins' })).toHaveCount(0);
    await expect(page.locator('[data-now]')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Clubs & courts' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Match commentary', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Find a club near you' })).toBeVisible();
    const rule = page.locator('[data-rule]');
    await expect(page.getByRole('heading', { name: 'Rule of the day' })).toBeVisible();
    await expect(rule.locator('h3')).toHaveText(/.+/);
    await expect(rule.locator('[data-rule-text]')).not.toBeEmpty();
    await expect(rule.locator('.rule__ref')).toHaveText(/^World Squash Singles Rules 2025, (Introduction and )?Rules? \d+\.\d+/);
    await expect(page.getByRole('link', { name: 'Singles rules →' })).toHaveAttribute('href', /worldsquash\.sport/);
    await expect(page.getByRole('link', { name: "What's on" })).toBeVisible();
  });

  test('home shows the latest photos and All photos opens the gallery', async ({ page }) => {
    await page.route('https://klxyjmwiaivvqjbhxzak.supabase.co/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.includes('/object/sign/')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              error: null,
              path: 'photos/weekend.jpg',
              signedURL: '/object/sign/contributions/photos/weekend.jpg?token=test',
            },
          ]),
        });
        return;
      }
      if (path.includes('/rest/v1/contributions')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              caption: 'County weekend',
              storage_path: 'photos/weekend.jpg',
            },
          ]),
        });
        return;
      }
      await route.fallback();
    });
    await open(page);
    const photos = page.locator('#home-photos');
    await expect(photos.getByRole('heading', { name: 'Photos' })).toBeVisible();
    await photos.getByRole('button', { name: 'County weekend' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();
    await photos.getByRole('link', { name: 'All photos →' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Gallery' })).toBeVisible();
  });

  test('about, county teams, and tournaments have their headings and a way onward', async ({ page }) => {
    await open(page, 'about/');
    await expect(page.getByRole('heading', { level: 1, name: 'About Beds SRA' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'get in touch' })).toBeVisible();

    await open(page, 'county-teams/');
    await expect(page.getByRole('heading', { level: 1, name: 'County Teams' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Steve Davies' })).toBeVisible();

    await open(page, 'tournaments/');
    await expect(page.getByRole('heading', { level: 1, name: 'Tournaments' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'All events →' })).toBeVisible();
  });

  test('the clubs index lists every club and a card opens that club', async ({ page }) => {
    await open(page, 'clubs/');
    await expect(page.getByRole('heading', { level: 1, name: 'Clubs & courts' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Associate clubs' })).toBeVisible();
    const carlton = page.locator('article.club', { has: page.getByRole('link', { name: 'Carlton Squash Club', exact: true }) });
    await expect(carlton.getByText('Associate', { exact: true })).toBeVisible();
    const league = page.locator('section').filter({ has: page.getByRole('heading', { name: 'League clubs' }) });
    await expect(league.getByRole('link', { name: 'Carlton Squash Club' })).toHaveCount(0);
    for (const name of clubs) {
      await expect(page.getByRole('link', { name, exact: true }).first()).toBeVisible();
    }
    await page.getByRole('link', { name: 'Club Towers', exact: true }).first().click();
    await expect(page).toHaveURL(/\/clubs\/club-towers\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Club Towers' })).toBeVisible();
    await expect(page.locator('address')).toContainText('Clapham Road');
    await expect(page.locator('address')).toContainText('MK41 6EL');
    await expect(page.getByRole('link', { name: 'info@clubtowers.com' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'League teams' })).toBeVisible();
  });

  test('a document offers its file, and a missing file still leaves a page', async ({ page }) => {
    await open(page, 'documents/accounts-2025-2026/');
    await expect(page.getByRole('heading', { level: 1, name: 'Accounts 2025–26' })).toBeVisible();
    const accounts = page.getByRole('link', { name: 'Download PDF' });
    const accountsHref = await accounts.getAttribute('href');
    expect(accountsHref).toBeTruthy();
    expect((await page.request.get(accountsHref!)).ok()).toBeTruthy();

    await open(page, 'documents/personal-disclosure-form/');
    await expect(page.getByRole('heading', { level: 1, name: 'Personal Disclosure Form' })).toBeVisible();
    await expect(page.getByText('No file has been uploaded for this document yet.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveCount(0);
  });

  test('minutes are listed by date and the PDF opens', async ({ page }) => {
    await open(page, 'documents/');
    await expect(page.getByRole('heading', { level: 1, name: 'Documents & minutes' })).toBeVisible();
    const poster = page.locator('li', { hasText: 'Junior County Closed 2026 poster' });
    await expect(poster).toBeVisible();
    const posterPdf = poster.getByRole('link', { name: 'PDF' });
    const posterHref = await posterPdf.getAttribute('href');
    expect(posterHref).toMatch(/beds-junior-county-closed-2026\.pdf$/);
    expect((await page.request.get(posterHref!)).ok()).toBeTruthy();
    const minutes = page.locator('li', { hasText: 'AGM – 23 September 2026' });
    await expect(minutes).toBeVisible();
    await expect(minutes).toContainText('23 September 2026');
    const pdf = minutes.getByRole('link', { name: 'PDF' });
    const href = await pdf.getAttribute('href');
    expect(href).toMatch(/agm-2026-09-23\.pdf$/);
    expect((await page.request.get(href!)).ok()).toBeTruthy();
    await minutes.getByRole('link', { name: 'Read' }).click();
    await expect(page).toHaveURL(/\/documents\/minutes\/2026-09-23-agm\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('23 September 2026');
  });

  test('the events list and the calendar download name the same events', async ({ page }) => {
    await open(page, 'events/');
    await expect(page.getByRole('heading', { level: 1, name: 'Events' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Junior County Closed' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Winter League 2026/27 begins' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'PSA tour in England' })).toBeVisible();
    await expect(page.locator('#psa-tour a[href*="psasquashtour.com/tournament/"]').first()).toBeVisible();
    await expect(page.locator('#psa-tour iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\//);
    const calendar = await page.request.get('events.ics');
    expect(calendar.ok()).toBeTruthy();
    const body = await calendar.text();
    expect(body).toContain('SUMMARY:Junior County Closed');
    expect(body).toContain('SUMMARY:Winter League 2026/27 begins');

    await page.getByRole('link', { name: 'Junior County Closed' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Junior County Closed' })).toBeVisible();
    await expect(page.locator('.when')).toContainText('Towers Health & Racquets Club');
    await expect(page.locator('.when')).toContainText('8 Nov 2026');
  });

  test('the gallery lists the album and the album page names it', async ({ page }) => {
    await open(page, 'gallery/');
    await expect(page.getByRole('heading', { level: 1, name: 'Gallery' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'County Closed 2026' })).toBeVisible();
    await expect(page.getByText('0 photos')).toBeVisible();
    await page.getByRole('link', { name: 'County Closed 2026' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'County Closed 2026' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'tournament report' })).toBeVisible();
    await expect(page.locator('.masonry img')).toHaveCount(0);
  });

  test('a sent-in gallery photo opens larger', async ({ page }) => {
    await page.route('https://klxyjmwiaivvqjbhxzak.supabase.co/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.includes('/object/sign/')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              error: null,
              path: 'photos/weekend.jpg',
              signedURL: '/object/sign/contributions/photos/weekend.jpg?token=test',
            },
          ]),
        });
        return;
      }
      if (path.includes('/rest/v1/contributions')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              id: 'p1',
              kind: 'photo',
              caption: 'County weekend',
              credit: 'Pat Player',
              storage_path: 'photos/weekend.jpg',
            },
          ]),
        });
        return;
      }
      await route.fallback();
    });
    await open(page, 'gallery/');
    const photo = page.getByRole('button', { name: 'County weekend' });
    await expect(photo).toBeVisible();
    await photo.click();
    const view = page.getByRole('dialog');
    await expect(view).toBeVisible();
    await expect(view.locator('img')).toHaveAttribute('src', /weekend\.jpg/);
    await view.getByRole('button', { name: 'Close' }).click();
    await expect(view).toBeHidden();
  });

  test('news links to each story, and a story shows its date', async ({ page }) => {
    await open(page, 'news/');
    await expect(page.getByRole('heading', { level: 1, name: 'News' })).toBeVisible();
    const mainNews = page.locator('[data-news-grid]');
    await expect(page.locator('[data-filter]')).toHaveText(['Leagues', 'Juniors', 'Tournaments', 'Wider squash', 'Website', 'All']);
    await expect(page.locator('[data-filter="leagues"]')).toHaveClass(/is-active/);
    await expect(mainNews.getByRole('link', { name: /Guy Mercer beat Simon Bloomfield/ })).toBeVisible();
    await expect(mainNews.getByRole('link', { name: 'Entries open for the Junior County Closed' })).toBeHidden();
    await expect(mainNews.getByRole('link', { name: 'Welcome to the new Bedfordshire Squash website' })).toBeHidden();
    await page.getByRole('button', { name: 'Juniors' }).click();
    await expect(mainNews.getByRole('link', { name: 'Entries open for the Junior County Closed' })).toBeVisible();
    await page.getByRole('button', { name: 'All' }).click();
    await expect(mainNews.getByRole('link', { name: 'England dates from the PSA tour' })).toBeVisible();
    await expect(mainNews.getByRole('link', { name: /Minigame mk4 board/ })).toHaveCount(1);
    await expect(mainNews.getByRole('link', { name: 'Minigame mk4 is played on the floor' })).toBeVisible();
    await expect(mainNews.getByRole('link', { name: 'My Squash is coming soon' })).toBeVisible();
    await page.getByRole('button', { name: 'Website' }).click();
    await expect(mainNews.getByRole('link', { name: 'Welcome to the new Bedfordshire Squash website' })).toBeVisible();
    await expect(mainNews.getByRole('link', { name: 'Guy Mercer beat Simon Bloomfield' })).toBeHidden();
    await page.getByRole('link', { name: 'Welcome to the new Bedfordshire Squash website' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Welcome to the new Bedfordshire Squash website' })).toBeVisible();
    await expect(page.locator('article time').first()).toHaveText('26 September 2026');
    await expect(page.locator('[data-article-slug] .pill')).toHaveText('Website');
  });

  test('an archived match stays in the news list and a deleted match leaves the site', async ({ page }) => {
    await page.route('**/rpc/match_article_places', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { slug: '2026-10-13-jenkins-gibson', place: 'history' },
          { slug: '2026-08-11-league-match', place: 'gone' },
        ]),
      }),
    );
    await open(page);
    await expect(page.locator('[data-now] a[href*="2026-10-13-jenkins-gibson"]')).toHaveCount(0);
    await expect(page.locator('[data-home-news] a[href*="2026-10-13-jenkins-gibson"]')).toHaveCount(0);
    await open(page, 'news/');
    await expect(page.locator('[data-news-grid] a[href*="2026-10-13-jenkins-gibson"]')).toHaveCount(0);
    const history = page.locator('[data-match-history]');
    await expect(history.locator('summary')).toContainText('Match history');
    await expect(history.getByRole('link', { name: /Charlie Jenkins beat David Gibson/i })).toBeHidden();
    await history.locator('summary').click();
    await expect(history.getByRole('link', { name: /Charlie Jenkins beat David Gibson/i })).toBeVisible();
    await expect(page.locator('[data-news-grid] a[href*="2026-08-11-league-match"]')).toHaveCount(0);
    await open(page, 'news/2026-08-11-league-match/');
    await expect(page.locator('[data-article-body]')).toHaveText('This article has been taken off the site.');
  });

  test('the juniors page links to the entry form and not the missing codes of conduct', async ({ page }) => {
    await open(page, 'juniors/');
    await expect(page.getByRole('heading', { level: 1, name: 'Juniors' })).toBeVisible();
    await expect(page.getByText('Gail Clark — Junior Team Manager')).toBeVisible();
    await expect(page.getByText('Dan Evans — Assistant Coach')).toBeVisible();
    await expect(page.getByText('Sunday 7th February 2027')).toBeVisible();
    await expect(page.getByText('Bedford Schools Tournament')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Enter', exact: true })).toHaveAttribute('href', /\/juniors\/closed\/$/);
    await expect(page.getByRole('img', { name: /Bedfordshire County Closed junior squash tournament/i })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Download the poster' })).toHaveAttribute('href', /beds-junior-county-closed-2026\.pdf$/);
    await expect(page.getByRole('heading', { name: 'Junior County Closed', level: 3 }).first().locator('xpath=..')).toContainText('Entry is free.');
    await expect(page.getByRole('link', { name: 'Code of Conduct for Juniors' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Code of Conduct for Parents' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Child Protection Policy Statement' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'bsrajunior@gmail.com' })).toHaveCount(2);

    await open(page, 'documents/');
    await expect(page.getByRole('heading', { name: 'Codes of Conduct' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Code of Conduct for Juniors' })).toHaveCount(0);
  });

  test('a missing page explains itself and links home', async ({ page }) => {
    await open(page, 'no-such-page/');
    await expect(page.getByRole('heading', { level: 1, name: '404 — Out of court' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to the home page' }).click();
    await expect(page).toHaveURL(/\/beds-squash\/?$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Squash in Bedfordshire');
  });

  test('the mobile menu opens, follows a link, and the next page starts closed', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    const toggle = page.locator('[data-menu-toggle]');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#site-nav')).toHaveClass(/is-open/);
    await page.locator('#site-nav').getByRole('link', { name: 'News', exact: true }).click();
    await expect(page).toHaveURL(/\/news\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'News' })).toBeVisible();
    await expect(page.locator('[data-menu-toggle]')).toHaveAttribute('aria-expanded', 'false');
  });
});

function tournament(matches: [number, string, string, string, string?][]): TournamentData {
  return {
    id: 1,
    title: 'Test',
    dates: ['2027-01-07'],
    grades: ['A Grade'],
    entries: [],
    syncedAt: '',
    matches: matches.map(([id, round, home, away, score = '']) => ({
      id, round, home, away, score, date: '2027-01-07', start: '18:00', end: '18:30', court: 'Court 1', grade: 'A Grade',
    })),
  };
}

test('a new draw keeps every match in its place before the players are known', () => {
  // Match 1 is Ann's bye, so Sport Manager leaves it out.
  const data = tournament([
    [2, 'R1', 'Bob', 'Cat'],
    [3, 'R1', 'Dan', 'Eve'],
    [4, 'R1', 'Fay', 'Gus'],
    [5, 'R2', 'Ann', '-'],
    [6, 'R2', '-', '-'],
    [7, 'R3', '-', '-'],
  ]);
  data.entries = [
    { grade: 'A Grade', name: 'Ann', seed: '1', club: '' },
    { grade: 'A Grade', name: 'Bob', seed: '5/7', club: '' },
  ];
  const html = renderDraw(data, 'A Grade');
  expect(html).toContain('<span class="seed">1</span><span class="who">Ann</span>');
  expect(html).toContain('<span class="seed">5/7</span><span class="who">Bob</span>');
  expect(html).not.toContain('Also played');
  expect(html).not.toContain('#-"');
  const [top, bottom] = html.split('Bottom half');
  for (const name of ['Ann', 'Bob', 'Cat']) expect(top).toContain(name);
  for (const name of ['Dan', 'Eve', 'Fay', 'Gus']) expect(bottom).toContain(name);
  const board = renderBoard(data, { day: '2027-01-07', grade: 'all', today: '', nowMinutes: null });
  expect(board).toContain('Players to be decided');
  expect(board).not.toContain('#-"');
});

test('the draw shows when a match is due until its result is in', () => {
  const due = /<span class="due">Thu,? 7 Jan, 18:00 · Court 1<\/span>/g;
  const open = renderDraw(tournament([[1, 'R1', 'Ann', 'Bob'], [2, 'R1', 'Cat', 'Dan'], [3, 'R2', '-', '-']]), 'A Grade');
  expect(open.match(due)).toHaveLength(2);
  expect(open).toMatch(/Players to be decided<\/span><\/strong><p>Thu,? 7 Jan, 18:00 · Court 1<\/p>/);
  const played = renderDraw(tournament([[1, 'R1', 'Ann', 'Bob', '11-1,11-2,11-3'], [2, 'R1', 'Cat', 'Dan'], [3, 'R2', 'Ann', '-']]), 'A Grade');
  expect(played.match(due)).toHaveLength(1);
  expect(played).toContain('11-1, 11-2, 11-3</span>');
});

test('a grade where everyone plays everyone is shown as a round robin', () => {
  const html = renderDraw(tournament([[1, 'R1', 'Ann', 'Bob'], [5, 'R2', 'Bob', 'Cat'], [9, 'R3', 'Ann', 'Cat']]), 'A Grade');
  expect(html).toContain('Round robin');
  expect(html).not.toContain('Top half');
  expect(html.match(/class="cell"/g)).toHaveLength(3);
});
