/*
  The file system calls the app uses. On the phone, expo-file-system itself;
  the web build has its own small version (fs.web.ts).
*/
export { Directory, File, Paths } from "expo-file-system";

/* Native files need no loading. The web build reads its store before the app starts. */
export const fsReady: Promise<void> = Promise.resolve();
