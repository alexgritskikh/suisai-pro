(() => {
  const { hostname, pathname } = window.location;
  const isProduction = hostname === "alexgritskikh.github.io"
    && (pathname === "/suisai-pro" || pathname.startsWith("/suisai-pro/"));
  if (!isProduction) return;

  const counterId = 106319020;
  const tag = document.createElement("script");
  tag.async = true;
  tag.src = "https://mc.yandex.ru/metrika/tag.js";

  window.ym ||= function () {
    (window.ym.a ||= []).push(arguments);
  };
  window.ym.l = Date.now();
  window.ym(counterId, "init", {
    ssr: true,
    trackLinks: true,
    clickmap: false,
    webvisor: false,
  });
  document.head.append(tag);
})();
