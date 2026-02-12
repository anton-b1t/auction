const express = require('express');
const app = express();
app.use(express.json());
const PORT = 4000;

app.post('/pay', (req, res) => {
    const { user, amount } = req.body;
    // Имитация задержки банка
    console.log(`[BANK] Обработка платежа для ${user} на сумму ${amount}...`);
    
    setTimeout(() => {
        console.log(`[BANK] Платеж успешен.`);
        res.json({ status: "Paid", transactionId: Math.random().toString(36).substr(2, 9) });
    }, 1000);
});

app.listen(PORT, () => {
    console.log(`Сервис Платежей (Банк) запущен на порту ${PORT}`);
});

