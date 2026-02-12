const express = require('express');
const proxy = require('express-http-proxy');
const rateLimit = require('express-rate-limit');
const apicache = require('apicache');
const axios = require('axios'); // Для проверки здоровья
const app = express();
const PORT = 3000;
const cache = apicache.middleware;

app.use(express.json());
app.use(express.static('public'));

// КОНФИГ СЕРВЕРОВ

// Список серверов с их статусом
let biddingNodes = [
    { url: 'http://localhost:3001', isHealthy: true },
    { url: 'http://localhost:3002', isHealthy: true }
];

// МОНИТОРИНГ СОСТОЯНИЙ 

// Функция проверки состояния
const checkHealth = async () => {
    for (let node of biddingNodes) {
        try {
            // Пытаемся достучаться до /health за 1 секунду
            await axios.get(`${node.url}/health`, { timeout: 1000 });
            if (!node.isHealthy) {
                console.log(`[HEALTH] ✅ Сервер ${node.url} заработал`);
                node.isHealthy = true;
            }
        } catch (error) {
            if (node.isHealthy) {
                console.log(`[HEALTH] ❌ Сервер ${node.url} УМЕР. Исключаем из ротации.`);
                node.isHealthy = false;
            }
        }
    }
};

// Запускаем проверку каждые 5 секунд
setInterval(checkHealth, 5000);

// БАЛАНСИРОВЩИК SMART ROUND ROBIN
let currentNodeIndex = 0;

const getHealthyNode = () => {
    // Фильтруем только живые узлы
    const healthyNodes = biddingNodes.filter(n => n.isHealthy);
    
    if (healthyNodes.length === 0) {
        return null; // Всё умерло
    }

    // Round Robin только по живым
    const node = healthyNodes[currentNodeIndex % healthyNodes.length];
    currentNodeIndex++;
    return node.url;
};

// ЗАЩИТА ОТ СПАМА

// не более 100 запросов за 15 минут с одного IP
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: "Слишком много запросов с вашего IP, попробуйте позже."
});

// не более 5 ставок в минуту 
const bidLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 5,
    message: { success: false, message: "Вы делаете ставки слишком часто! Остыньте." }
});

app.use(globalLimiter);

// МАРШРУТЫ 

// 1. КАТАЛОГ (С КЕШИРОВАНИЕМ)
// cache('1 minute') означает, что Gateway запомнит ответ на 1 минуту.
// Если 1000 человек запросят каталог, сервис Bidding получит только 1 запрос.
app.get('/api/auction/lots', cache('1 minute'), (req, res, next) => {
    const target = getHealthyNode();
    if (!target) return res.status(503).json({ message: "Нет доступных серверов" });
    
    proxy(target, {
        proxyReqPathResolver: () => '/lots'
    })(req, res, next);
});

// 2. ДЕТАЛИ ЛОТА (БЕЗ КЕША, так как цена меняется быстро)
app.get('/api/auction/lots/:id', (req, res, next) => {
    const target = getHealthyNode();
    if (!target) return res.status(503).json({ message: "Нет доступных серверов" });

    proxy(target, {
        proxyReqPathResolver: (req) => `/lots/${req.params.id}`
    })(req, res, next);
});

// 3. СТАВКИ (С ЗАЩИТОЙ ОТ СПАМА)
// bidLimiter защищает этот конкретный маршрут
app.post('/api/auction/bid', bidLimiter, (req, res, next) => {
    const target = getHealthyNode();
    if (!target) return res.status(503).json({ message: "Аукцион временно недоступен" });

    console.log(`[GATEWAY] Ставка направлена на ${target}`);
    proxy(target, {
        proxyReqPathResolver: () => '/bid'
    })(req, res, next);
});

// 4. БАНК И УВЕДОМЛЕНИЯ
app.use('/api/bank', proxy('http://localhost:4000'));
app.use('/api/notify', proxy('http://localhost:5000'));

app.listen(PORT, () => {
    console.log(`Smart Gateway запущен на порту ${PORT}`);
    console.log('Мониторинг серверов активирован...');
});

