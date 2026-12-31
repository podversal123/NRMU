/** A new value on every render of a server page, so that a message sent again (a second save) is shown again. */
export const toastStamp = () => Math.random();
