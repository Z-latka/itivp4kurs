// HashRouter processes the same fragment links as the existing buttons and notifications.
export const navigate = (to) => {
  window.location.hash = `/${to}`;
};
