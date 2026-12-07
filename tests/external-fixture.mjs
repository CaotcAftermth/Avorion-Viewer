import {resolve,join} from 'node:path';
export function externalFixture(relative) {
  const root=process.env.AVORION_FIXTURE_DIR;
  if(!root)throw new Error('This optional check requires AVORION_FIXTURE_DIR containing '+relative+'. See CONTRIBUTING.md.');
  return join(resolve(root),relative)+(relative.endsWith('/')?'/':'');
}
