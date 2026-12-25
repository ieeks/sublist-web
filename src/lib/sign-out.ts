import { signOut } from "firebase/auth";

import { auth } from "./firebase";

/** After the reload the sign-in screen also deletes the stored copy of the data. */
export async function signOutHere() {
  await signOut(auth);
  window.location.reload();
}
