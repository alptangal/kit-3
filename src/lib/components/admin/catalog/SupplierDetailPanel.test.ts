import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { preprocess, compile } from 'svelte/compiler';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

describe('SupplierDetailPanel source contract', () => {
 it('compiles as a presentational panel and keeps controller boundaries', async () => {
  const filename=fileURLToPath(new URL('./SupplierDetailPanel.svelte', import.meta.url));
  const source=readFileSync(filename,'utf8');
  const result=await preprocess(source,vitePreprocess(),{filename});
  expect(()=>compile(result.code,{filename,generate:'client',dev:true})).not.toThrow();
  expect(source).not.toMatch(/fetchSecure|fetch\(|window\.open|ModalContainer|<Modal/);
 });
});
