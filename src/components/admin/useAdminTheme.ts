import { useEffect } from "react";

/** Applies the admin colour tokens to <body>, so dialogs and menus rendered in portals get them too. */
export const useAdminTheme = () => {
  useEffect(() => {
    document.body.classList.add("admin-theme");
    return () => document.body.classList.remove("admin-theme");
  }, []);
};
