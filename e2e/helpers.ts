import type { Page } from '@playwright/test';

// Every value in these tests is made up. Times are Korean: 08:00 there is still the day before in UTC.
export const at = (time: string) => new Date(`2026-12-${time}:00+09:00`);
export const openAt = async (page: Page, time: string) => {
  await page.clock.setFixedTime(at(time));
  await page.goto('/');
};

export const goal = (page: Page) => page.getByLabel('오늘의 목표');
export const weight = (page: Page) => page.getByLabel('체중 (kg)');
export const sleep = (page: Page) => page.getByLabel('수면 (시간)');
export const energy = (page: Page) => page.getByLabel(/^(오늘|이날) 에너지/);
export const meal = (page: Page) => page.getByLabel(/^(오늘|이날) 식사/);

export const press = (page: Page, name: string) => page.getByRole('button', { name }).click();
// The cells of one day in the report's table: weight, sleep, energy.
export const row = (page: Page, day: string) => page.getByRole('row', { name: day }).getByRole('cell');
