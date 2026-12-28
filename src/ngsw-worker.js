// Самознищувальний службовий працівник.
//
// Раніше сайт збирався з Angular Service Worker. Він кешував оболонку сайту і
// підставляв її на будь-яку адресу без крапки, через що в адмінці замість поля
// вводу показувалася сторінка 404, а відвідувачі після оновлення сайту бачили
// стару версію, доки не чистили кеш вручну.
//
// Просто прибрати працівника зі збірки мало: у тих, хто вже заходив на сайт,
// він залишиться назавжди. Тому на його адресу кладеться цей файл. Браузер
// перевіряє адресу працівника під час кожного переходу, бачить іншу програму,
// встановлює її, а вона знімає реєстрацію, видаляє всі кеші і перезавантажує
// відкриті вкладки. Після цього браузер забуває про працівника остаточно.
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    const names = await caches.keys();
    await Promise.all(names.map(function (n) { return caches.delete(n); }));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach(function (c) { c.navigate(c.url); });
  })());
});
