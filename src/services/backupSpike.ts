import { Directory, File } from 'expo-file-system';

export interface FolderSpikeResult {
  uri: string;
  name: string;
  wroteFile: string;
  verifiedContent: boolean;
  entryCount: number;
}

/**
 * Phase 1 spike: verify Expo 58 Directory.pickDirectoryAsync() + SAF write/read/list/delete
 * works reliably on Android with a persisted directory URI.
 */
export async function pickFolderAndVerifyWrite(): Promise<FolderSpikeResult> {
  const dir = await Directory.pickDirectoryAsync();
  const testName = `pocketmood-spike-${Date.now()}.json`;
  const payload = JSON.stringify({ ok: true, ts: Date.now() });

  const file = dir.createFile(testName, 'application/json');
  file.write(payload);

  const reopened = new Directory(dir.uri);
  const entries = reopened.list();
  const target = entries.find((e): e is File => e instanceof File && e.name === testName);
  const readBack = target ? await target.text() : '';
  const verifiedContent = readBack === payload;

  if (target) {
    target.delete();
  }

  return {
    uri: dir.uri,
    name: dir.name,
    wroteFile: testName,
    verifiedContent,
    entryCount: reopened.list().length,
  };
}
