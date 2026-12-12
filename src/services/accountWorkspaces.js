import { callServer } from './server';
import { getProfile } from './auth';
export async function enrollWorkspace(uid, data) {
  const result = await callServer('enrollAccountWorkspace', data);
  const user = await getProfile(uid);
  if (!user) throw new Error('Your profile was saved. Reload the app to continue.');
  return {
    user,
    result
  };
}
