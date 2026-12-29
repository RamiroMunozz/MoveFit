import { assertReachable, loadLocalEnv } from "../../scripts/catalog/env";

// Database tests fail here, never skip, when the local stack is not usable.
export default async function setup(): Promise<void> {
  try {
    await assertReachable(loadLocalEnv());
  } catch (error) {
    // Only the message: an underlying client error can repeat a configured value.
    throw new Error((error as Error).message);
  }
}
