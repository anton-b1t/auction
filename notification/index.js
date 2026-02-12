const express = require('express');
const app = express();
app.use(express.json());
const PORT = 5000;

app.post('/send', (req, res) => {
    const { user, message } = req.body;
    console.log(`[NOTIFY] 📧 Отправка email для ${user}: "${message}"`);
    res.json({ status: "Sent" });
});

app.listen(PORT, () => {
    console.log(`Сервис Уведомлений запущен на порту ${PORT}`);
});
