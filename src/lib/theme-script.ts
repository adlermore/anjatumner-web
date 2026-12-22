/**
 * Shared by the server (which prints the script into <head>) and the client
 * (which reads the same storage key), so it lives outside "use client" code.
 */
export const THEME_STORAGE_KEY = "theme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Runs before the first paint and puts the `dark` class on <html>: the saved
 * choice if there is one, otherwise the system setting.
 */
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("${DARK_QUERY}").matches?"dark":"light";document.documentElement.classList.toggle("dark",t==="dark")}catch(e){}})()`;
