const express = require('express');
const app = express();
app.use(express.json());

const PORT = process.argv[2] || 3001;

// Вспомогательная функция для времени
const futureTime = (hours) => Date.now() + hours * 60 * 60 * 1000;

// База данных лотов
const lots = [
    {
        id: 1,
        title: "2021 BMW M5 (F90) Competition",
        description: "Удар в переднюю часть. Двигатель смещен. Подушки безопасности сработали. Документы Salvage.",
        damage: "Front End",
        images: [
            "https://avatars.mds.yandex.net/i?id=9bcadb3e540fcf443dfe179a9ddae48f_l-5245014-images-thumbs&n=13",
            "https://img.freepik.com/premium-photo/sleek-black-luxury-sedan-with-blue-headlights-blue-background_605905-116472.jpg?semt=ais_hybrid",
            "https://img.freepik.com/premium-photo/car-with-logo-hood_1257811-17902.jpg?semt=ais_hybrid&w=740"
        ],
        price: 15000,
        currency: "$",
        endTime: futureTime(2),
        bids: [
            { user: "Dealer_One", amount: 14500, time: "10:00" },
            { user: "Alex_Fix", amount: 15000, time: "10:15" }
        ]
    },
    {
        id: 2,
        title: "2022 Porsche 911 GT3",
        description: "Повреждение водой (Flood). Электроника не отвечает. Механика в идеале.",
        damage: "Water/Flood",
        images: [
            "https://avatars.mds.yandex.net/i?id=1d94f230ef74f5ddd517893ae488573b_l-5235022-images-thumbs&n=13",
            "https://img.freepik.com/premium-photo/automobile-sport-car-with-mountain-view_951586-147046.jpg?semt=ais_hybrid&w=740"
        ],
        price: 45000,
        currency: "$",
        endTime: futureTime(0.5),
        bids: [
            { user: "RichGuy", amount: 45000, time: "11:20" }
        ]
    },
    {
        id: 3,
        title: "2020 Ford Mustang Shelby GT500",
        description: "Перевертыш. Крыша деформирована. Заводится и едет (Run & Drive).",
        damage: "Rollover",
        images: [
            "https://img.freepik.com/premium-photo/black-luxury-sports-car-with-modernist-look-city-street_868749-3649.jpg?semt=ais_hybrid",
            "https://img.freepik.com/premium-photo/new-black-lamborghini-car_1131377-530.jpg?semt=ais_hybrid&w=740"
        ],
        price: 22000,
        currency: "$",
        endTime: futureTime(5),
        bids: []
    }
];

// Эндпоинт для проверки здоровья (ВАЖНО для балансировщика)
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'UP' });
});

// Получить все лоты
app.get('/lots', (req, res) => {
    const summary = lots.map(l => ({
        id: l.id,
        title: l.title,
        image: l.images[0],
        price: l.price,
        endTime: l.endTime
    }));
    console.log(`[BIDDING ${PORT}] Отдан список лотов`);
    res.json(summary);
});

// Получить один лот
app.get('/lots/:id', (req, res) => {
    const lot = lots.find(l => l.id == req.params.id);
    if (lot) res.json(lot);
    else res.status(404).json({ message: "Лот не найден" });
});

// Сделать ставку
app.post('/bid', (req, res) => {
    const { lotId, amount, user } = req.body;
    const lot = lots.find(l => l.id == lotId);
    
    if (lot && amount > lot.price) {
        lot.price = amount;
        const now = new Date();
        const timeString = `${now.getHours()}:${now.getMinutes().toString().padStart(2, '0')}`;
        
        lot.bids.unshift({ user: user || "Anon", amount: amount, time: timeString });
        
        console.log(`[BIDDING ${PORT}] Новая ставка: ${amount}`);
        res.json({ success: true, lot });
    } else {
        res.status(400).json({ success: false, message: "Ставка перебита или мала" });
    }
});

app.listen(PORT, () => {
    console.log(`Bidding Service запущен на порту ${PORT}`);
});

