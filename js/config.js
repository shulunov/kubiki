// Адрес базы рекордов Firebase, без «/» в конце. Пусто — рекорды только на этом телефоне.
const LIVE = 'https://kubiki-af76c-default-rtdb.europe-west1.firebasedatabase.app';
// На Mac при разработке используется тестовая база, чтобы не засорять настоящую таблицу.
export const DB_URL = ['localhost', '127.0.0.1'].includes(location.hostname) ? '/db' : LIVE;
