import { test, expect } from '@playwright/test';
import { apiLogin } from './helpers';

test.describe('API Endpoints', () => {
  test('GET /api/projects should return a list', async ({ request }) => {
    const response = await request.get('/api/projects');
    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(Array.isArray(data)).toBeTruthy();
  });

  test('GET /api/issues should return a list', async ({ request }) => {
    const response = await request.get('/api/issues');
    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(Array.isArray(data)).toBeTruthy();
  });

  test('POST /api/issues should reject unauthenticated requests', async ({ request }) => {
    const response = await request.post('/api/issues', {
      data: { title: 'Test Issue' },
    });
    expect(response.status()).toBe(401);
  });

  test('POST /api/issues should require projectId', async ({ request }) => {
    await apiLogin(request);
    const response = await request.post('/api/issues', {
      data: { title: 'Test Issue' },
    });
    expect(response.ok()).toBeFalsy();
    const data = await response.json();
    expect(data.error).toBeDefined();
  });
});