/** `/sign-in?next=…`: the sign-in page sends the person back here afterwards. */
export const signInThenBack = (path: string) => `/sign-in?next=${encodeURIComponent(path)}`;
export const signUpThenBack = (path: string) => `/sign-up?next=${encodeURIComponent(path)}`;
